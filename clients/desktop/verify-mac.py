"""Static cross-platform verification; does not claim a macOS launch test."""
import hashlib
import json
import posixpath
import stat
import struct
import zipfile
import plistlib
from pathlib import Path

root = Path(__file__).resolve().parent.parent
folder = root / 'releases' / 'ci-church-crm-mac'
reports = []
for arch, cpu in [('arm64', 0x0100000c), ('x64', 0x01000007)]:
    file = folder / f'CI-Church-CRM-1.0.0-macOS-{arch}.zip'
    with zipfile.ZipFile(file) as archive:
        assert archive.testzip() is None
        names = set(archive.namelist())
        link_targets = {i.filename:archive.read(i).decode() for i in archive.infolist()
                        if stat.S_ISLNK(i.external_attr >> 16)}
        def resolve_links(name):
            for _ in range(30):
                parts = name.split('/')
                for length in range(1,len(parts)+1):
                    partial = '/'.join(parts[:length])
                    if partial in link_targets:
                        name = posixpath.normpath(posixpath.join(posixpath.dirname(partial),link_targets[partial],*parts[length:]))
                        break
                else:
                    return name
            raise AssertionError('Cyclic framework link')
        prefix = 'CI Church CRM.app/Contents/'
        plist = plistlib.loads(archive.read(prefix + 'Info.plist'))
        assert plist['CFBundleIdentifier'] == 'com.cyventura.ci-church-crm'
        assert plist['CFBundleExecutable'] == 'CI Church CRM'
        assert plist['LSMinimumSystemVersion'] == '13.0'
        assert prefix + 'Resources/' + plist['CFBundleIconFile'] in names
        links = 0
        binaries = 0
        for info in archive.infolist():
            mode = info.external_attr >> 16
            assert info.create_system == 3
            if stat.S_ISLNK(mode):
                links += 1
                target = archive.read(info).decode()
                assert not target.startswith('/') and ':' not in target
                resolved = posixpath.normpath(posixpath.join(posixpath.dirname(info.filename), target))
                assert resolved.startswith('CI Church CRM.app/')
                resolved = resolve_links(resolved)
                assert resolved in names or resolved + '/' in names, resolved
            elif not info.is_dir():
                with archive.open(info) as stream:
                    header = stream.read(8)
                if header[:4] == b'\xcf\xfa\xed\xfe':
                    binaries += 1
                    assert mode & 0o111
                    assert struct.unpack('<I', header[4:8])[0] == cpu
        assert links == 14 and binaries >= 5
        asar = archive.read(prefix + 'Resources/app.asar')
        header_size = struct.unpack_from('<I', asar, 4)[0]
        json_size = struct.unpack_from('<I', asar, 12)[0]
        header = json.loads(asar[16:16+json_size])['files']
        def source(name):
            entry = header[name]
            offset = 8 + header_size + int(entry['offset'])
            return asar[offset:offset+entry['size']]
        assert set(header) == {'main.cjs','policy.cjs','target.json','package.json','offline.html'}
        assert json.loads(source('target.json')) == {'name':'CI Church CRM','path':'/crm#crm'}
        for name in ['main.cjs','policy.cjs','offline.html']:
            assert source(name) == (root / 'desktop' / name).read_bytes()
        main = source('main.cjs').decode()
        assert 'app.enableSandbox()' in main and 'sandbox:true' in main
        assert 'nodeIntegration:false' in main and 'contextIsolation:true' in main
        reports.append({'file':file.relative_to(root).as_posix(),'bytes':file.stat().st_size,
                        'sha256':hashlib.sha256(file.read_bytes()).hexdigest(),
                        'architecture':arch,'minimumMacOS':plist['LSMinimumSystemVersion'],
                        'frameworkLinks':links,'machOBinaries':binaries,'zipIntegrity':True,
                        'crmEntry':'/crm#crm','sourceMatchesVerifiedDesktop':True,
                        'signed':False,'notarized':False,'macOSLaunchTested':False})
receipt = {'status':'static-package-checks-passed','packages':reports,
           'limitations':['Built on Windows; no macOS execution test.',
                         'No Developer ID signing or Apple notarization.',
                         'Electron packager skips embedded framework integrity digest on Windows; runtime binary is unchanged.']}
destination = root / 'evidence' / 'mac-build'
destination.mkdir(parents=True,exist_ok=True)
(destination / 'package-verification.json').write_text(json.dumps(receipt,indent=2)+'\n')
print(json.dumps(receipt,indent=2))
