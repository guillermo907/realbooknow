from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json,os,stat
root=Path(__file__).resolve().parent.parent
out=root/'out';release=root/'release';release.mkdir(exist_ok=True)
if not (out/'index.html').is_file():raise SystemExit('Build the static app first')
def public_file(z,path,name):
 z.write(path,name)
 # Staged recordings can inherit NamedTemporaryFile's owner-only mode.
 # HostGator must be able to serve every authored public deployment file.
 z.getinfo(str(name)).external_attr=(stat.S_IFREG|0o644)<<16

# Only authored public server files; never package a local secret config.
with ZipFile(release/'jazzbook-hostgator-web.zip','w',ZIP_DEFLATED) as z:
 for f in sorted(out.rglob('*')):
  name=f.relative_to(out).as_posix()
  if f.is_dir():
   z.write(f,name+'/');z.getinfo(name+'/').external_attr=((stat.S_IFDIR|0o755)<<16)|0x10
  elif f.is_file() and name!='.htaccess':public_file(z,f,name)
 if 'api/' not in z.namelist():
  z.writestr('api/','');z.getinfo('api/').external_attr=((stat.S_IFDIR|0o755)<<16)|0x10
 public_file(z,root/'server/song.php','song.php')
 for name in ['index.php','song-pages.php','chart-directory.php','bootstrap.php','shared-config.php','master-admin.php','site.php','users.php','usage.php','subscriptions.php','plan-catalog.php','billing.php','paddle.php','.htaccess']:public_file(z,root/'server/api'/name,'api/'+name)
 z.writestr('.htaccess',(root/'server/web.htaccess').read_text().replace('ErrorDocument 404 /404.html','ErrorDocument 404 '+os.environ.get('NEXT_PUBLIC_BASE_PATH','')+'/404.html'))
 z.getinfo('.htaccess').external_attr=(stat.S_IFREG|0o644)<<16
 z.writestr('deployment.json',json.dumps({'app':'JazzCoda','backend':'PHP 8.2+ / MySQL','basePath':os.environ.get('NEXT_PUBLIC_BASE_PATH',''),'schema':7})+'\n')
 z.getinfo('deployment.json').external_attr=(stat.S_IFREG|0o644)<<16
with ZipFile(release/'jazzbook-hostgator-setup.zip','w',ZIP_DEFLATED) as z:
 for rel in ['server/private/config.example.php','server/private/config-path.example.php','server/sql/001_accounts_catalog.sql','server/sql/002_site_admin.sql','server/sql/003_users_usage.sql','server/sql/004_insight_allowances.sql','server/sql/005_billing.sql','server/sql/006_paddle_billing.sql','server/sql/007_lifetime_core.sql','docs/billing.md','docs/paddle-launch.md','server/private/prune-usage.php','docs/seo-and-indexing.md','LICENSE','NOTICE','THIRD_PARTY_NOTICES.md','docs/licensing-and-release.md','docs/audio-loading.md','docs/users-and-usage.md','docs/insight-allowances.md','docs/hostgator-rollout.md','docs/harmony-insights.md','docs/harmony-insights-validation.md','public/harmony-insights-sources.json']:
  p=root/rel
  if p.exists():z.write(p,rel)
print(release/'jazzbook-hostgator-web.zip');print(release/'jazzbook-hostgator-setup.zip')

import shutil
shutil.copy2(root/'server/sql/002_site_admin.sql',release/'jazzbook-site-admin.sql')

shutil.copy2(root/'server/sql/003_users_usage.sql',release/'jazzbook-users-usage.sql')

shutil.copy2(root/'server/sql/004_insight_allowances.sql',release/'jazzbook-insight-allowances.sql')

shutil.copy2(root/'server/sql/005_billing.sql',release/'jazzbook-billing.sql')
shutil.copy2(root/'server/sql/006_paddle_billing.sql',release/'jazzbook-paddle-billing.sql')

shutil.copy2(root/'server/sql/007_lifetime_core.sql',release/'jazzbook-lifetime-core.sql')
