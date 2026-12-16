"""Assemble available shipped-asset and installed-dependency license notices."""
from pathlib import Path
import json

ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / 'public/legal'
TARGET.mkdir(exist_ok=True)
(TARGET / 'JAZZBOOK-LICENSE.txt').write_text((ROOT / 'LICENSE').read_text())
sections = ['Jazzbook third-party notices\nOriginal third-party terms control their respective material.\nThis inventory includes installed build tools as well as runtime dependencies.\n']
for bank in ('studio-v1', 'studio-v2'):
    for item in sorted((ROOT / 'public/audio' / bank).iterdir()):
        if item.suffix.lower() in ('.md', '.txt'):
            sections.append(f'\n=== audio/{bank}/{item.name} ===\n{item.read_text()}')
sections.append('''\n=== Groove MIDI Dataset ===
Google LLC. Creative Commons Attribution 4.0 International.
Jon Gillick, Adam Roberts, Jesse Engel, Douglas Eck and David Bamman,
Learning to Groove with Inverse Sequence Transformations, ICML 2019.
https://magenta.tensorflow.org/datasets/groove
https://creativecommons.org/licenses/by/4.0/
Jazzbook adaptation: aggregate timing/velocity statistics from 291 training-set,
beat-only, 4/4 performances. No raw MIDI performances or note sequences shipped.
''')
packages, missing = [], []
lock = json.loads((ROOT / 'package-lock.json').read_text())
for rel, locked in sorted(lock.get('packages', {}).items()):
    folder = ROOT / rel
    if not rel.startswith('node_modules/') or not (folder / 'package.json').is_file():
        continue
    package = json.loads((folder / 'package.json').read_text())
    name = package.get('name', rel)
    texts = [p for p in folder.iterdir() if p.is_file() and p.name.lower().startswith(('license', 'licence', 'copying', 'notice'))]
    packages.append({'name': name, 'version': package.get('version'), 'license': package.get('license', locked.get('license', 'Review required')), 'notices': [p.name for p in texts]})
    sections.append(f'\n=== {name} {package.get("version", "")} ===\nDeclared license: {packages[-1]["license"]}\n')
    if not texts:
        missing.append(name)
        sections.append('No standalone license text found in this installed package; review upstream before redistributing it separately.\n')
    for p in sorted(texts):
        sections.append(p.name + '\n' + p.read_text(errors='replace'))
# Next distributes prebundled dependencies with their own notices, too.
for p in sorted((ROOT / 'node_modules/next/dist/compiled').rglob('*')):
    if p.is_file() and p.name.lower().startswith(('license', 'licence', 'notice')):
        sections.append('\n=== ' + str(p.relative_to(ROOT / 'node_modules')) + ' ===\n' + p.read_text(errors='replace'))
(TARGET / 'third-party-notices.txt').write_text('\n'.join(sections))
(TARGET / 'dependency-inventory.json').write_text(json.dumps({'scope': 'Installed packages, including build tools; not an independent legal certification', 'packages': packages, 'missingStandaloneText': missing}, indent=2) + '\n')
print(f'Legal notices: {len(packages)} installed dependencies; {len(missing)} lack standalone license text (see inventory)')
