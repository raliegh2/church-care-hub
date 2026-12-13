"""Archive a Mac bundle with Unix permissions and framework symlinks."""
import os
import stat
import sys
import zipfile
from pathlib import Path

bundle = Path(sys.argv[1]).resolve()
destination = Path(sys.argv[2]).resolve()
assert bundle.name == 'CI Church CRM.app' and bundle.is_dir()

def entries(directory):
    for entry in sorted(directory.iterdir()):
        yield entry
        if entry.is_dir() and not entry.is_symlink():
            yield from entries(entry)

with zipfile.ZipFile(destination, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
    for entry in entries(bundle):
        name = entry.relative_to(bundle.parent).as_posix()
        info = zipfile.ZipInfo(name + ('/' if entry.is_dir() and not entry.is_symlink() else ''))
        info.create_system = 3
        info.compress_type = zipfile.ZIP_DEFLATED
        if entry.is_symlink():
            info.external_attr = (stat.S_IFLNK | 0o777) << 16
            archive.writestr(info, os.readlink(entry).replace('\\', '/').encode())
        elif entry.is_dir():
            info.external_attr = ((stat.S_IFDIR | 0o755) << 16) | 0x10
            archive.writestr(info, b'')
        else:
            data = entry.read_bytes()
            executable = data[:4] in (b'\xcf\xfa\xed\xfe', b'\xce\xfa\xed\xfe', b'\xca\xfe\xba\xbe') or data.startswith(b'#!')
            info.external_attr = (stat.S_IFREG | (0o755 if executable else 0o644)) << 16
            archive.writestr(info, data)
print(destination)
