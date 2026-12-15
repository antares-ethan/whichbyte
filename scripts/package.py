"""Deterministic offline archive. PNG bytes are already in samples.js."""
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile, ZipInfo

root = Path(__file__).resolve().parent.parent
output = root / 'assets' / 'whichbyte-0.1.zip'
names = ['index.html', 'style.css', 'mark.svg', 'engine.js', 'samples.js', 'app.js']
with ZipFile(output, 'w') as archive:
    for name in names + ['LICENSE']:
        path = root / name if name == 'LICENSE' else root / 'docs' / name
        info = ZipInfo(name)
        info.create_system = 3
        info.external_attr = 0o100644 << 16
        archive.writestr(info, path.read_bytes())

checksum = sha256(output.read_bytes()).hexdigest() + '  ' + output.name + '\n'
output.with_suffix('.zip.sha256').write_bytes(checksum.encode('ascii'))
print(checksum, end='')
