-- Run after 001_accounts_catalog.sql and 002_site_admin.sql in the Jazzbook DB.
-- Additive and repeatable; existing Google identities and private libraries stay intact.
CREATE TABLE IF NOT EXISTS jazzbook_user_access (
 user_id BIGINT UNSIGNED NOT NULL,
 status ENUM('active','suspended') NOT NULL DEFAULT 'active',
 role ENUM('member','admin') NOT NULL DEFAULT 'member',
 plan ENUM('free','pro') NOT NULL DEFAULT 'free',
 analytics_consent TINYINT UNSIGNED NULL DEFAULT NULL,
 revision BIGINT UNSIGNED NOT NULL DEFAULT 0,
 updated_by BIGINT UNSIGNED NULL,
 updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 PRIMARY KEY(user_id), KEY jazzbook_access_status(status),
 CONSTRAINT jazzbook_access_user FOREIGN KEY(user_id) REFERENCES jazzbook_users(id) ON DELETE CASCADE,
 CONSTRAINT jazzbook_access_editor FOREIGN KEY(updated_by) REFERENCES jazzbook_users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS jazzbook_usage_sessions (
 id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 user_id BIGINT UNSIGNED NOT NULL,
 started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 last_seen_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 sequence_no INT UNSIGNED NOT NULL DEFAULT 0,
 active_seconds INT UNSIGNED NOT NULL DEFAULT 0,
 playback_seconds INT UNSIGNED NOT NULL DEFAULT 0,
 event_count INT UNSIGNED NOT NULL DEFAULT 0,
 PRIMARY KEY(id), KEY jazzbook_usage_user_time(user_id,started_at), KEY jazzbook_usage_time(started_at),
 CONSTRAINT jazzbook_usage_user FOREIGN KEY(user_id) REFERENCES jazzbook_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS jazzbook_usage_events (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
 event_key CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 session_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 user_id BIGINT UNSIGNED NOT NULL,
 kind ENUM('feature','pro_impression','pro_click','pro_dismiss') NOT NULL,
 name VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(id), UNIQUE KEY jazzbook_usage_dedupe(user_id,event_key),
 KEY jazzbook_event_kind_time(kind,created_at), KEY jazzbook_event_user_time(user_id,created_at),
 CONSTRAINT jazzbook_event_session FOREIGN KEY(session_id) REFERENCES jazzbook_usage_sessions(id) ON DELETE CASCADE,
 CONSTRAINT jazzbook_event_user FOREIGN KEY(user_id) REFERENCES jazzbook_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS jazzbook_user_audit (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
 actor_id BIGINT UNSIGNED NOT NULL,
 target_id BIGINT UNSIGNED NOT NULL,
 before_value TEXT NOT NULL,
 after_value TEXT NOT NULL,
 reason VARCHAR(500) NOT NULL DEFAULT '',
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(id), KEY jazzbook_audit_target(target_id,created_at), KEY jazzbook_audit_time(created_at),
 CONSTRAINT jazzbook_audit_actor FOREIGN KEY(actor_id) REFERENCES jazzbook_users(id),
 CONSTRAINT jazzbook_audit_target FOREIGN KEY(target_id) REFERENCES jazzbook_users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
UPDATE jazzbook_meta SET value=GREATEST(value,3) WHERE name='schema';
