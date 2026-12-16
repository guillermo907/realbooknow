<?php
declare(strict_types=1);

function is_master_admin(array $identity,array $configuration): bool {
    $subject=$configuration['master_admin_subject']??null;
    $email=$configuration['master_admin_email']??null;
    if($subject!==null||$email!==null){
        return (is_string($subject)&&$subject!==''&&hash_equals($subject,(string)($identity['google_sub']??'')))
            ||(is_string($email)&&$email!==''&&strtolower(trim($email))===strtolower((string)($identity['email']??'')));
    }
    // Existing installations with one unambiguous administrator need no role
    // migration. Multiple administrators require an explicit owner identity;
    // list order must never silently promote another administrator.
    $emails=array_values(array_unique(array_map(static fn($v)=>strtolower(trim($v)),array_filter($configuration['admin_emails']??[],static fn($v)=>is_string($v)&&trim($v)!==''))));
    $subjects=array_values(array_unique(array_filter($configuration['admin_subjects']??[],static fn($v)=>is_string($v)&&$v!=='')));
    if(count($emails)>1||count($subjects)>1||(!$emails&&!$subjects))return false;
    return (!$emails||$emails[0]===strtolower((string)($identity['email']??'')))&&(!$subjects||hash_equals($subjects[0],(string)($identity['google_sub']??'')));
}
