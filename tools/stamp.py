#!/usr/bin/env python3
"""Run this before publishing: python3 tools/stamp.py

It lists every game file in sw.js, so the game works without Wi-Fi, and gives the
list a new version name whenever anything has changed.
"""
import hashlib, json, pathlib, re

root = pathlib.Path(__file__).resolve().parent.parent
wanted = [root / 'index.html', root / 'manifest.webmanifest']
for folder, kinds in (('css', ('.css',)), ('js', ('.js',)), ('icons', ('.png',)), ('art', ('.webp',))):
    wanted += sorted(p for p in (root / folder).rglob('*') if p.suffix in kinds)
digest = hashlib.sha256()
for path in wanted:
    digest.update(str(path.relative_to(root)).encode() + path.read_bytes())
files = ['./'] + [str(p.relative_to(root)) for p in wanted]
sw = root / 'sw.js'
text = sw.read_text()
text = re.sub(r"const VERSION = .*;", f"const VERSION = '{digest.hexdigest()[:12]}';", text)
text = re.sub(r"const FILES = \[.*?\];", 'const FILES = ' + json.dumps(files, indent=2).replace('"', "'") + ';', text, flags=re.S)
sw.write_text(text)
print(len(files), 'files,', digest.hexdigest()[:12])
