from pathlib import Path
from tempfile import TemporaryDirectory
import json,shutil,sys,zipfile
root=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root/'tools'))
from game_package import build

with TemporaryDirectory() as tmp:
    out=Path(tmp)/'out'
    for name in ('games/vanakkam','games/skriv-og-gaet','examples/skriv-svaret'):
        folder=root/name
        package=build(folder,out)
        first=package.read_bytes()
        assert build(folder,out).read_bytes()==first
        with zipfile.ZipFile(package) as z:
            assert z.testzip() is None
            assert z.read('index.html')==(folder/'index.html').read_bytes()
    bad=Path(tmp)/'bad'
    shutil.copytree(root/'examples/skriv-svaret',bad)
    manifest=bad/'manifest.json'
    meta=json.loads(manifest.read_text())
    meta['id']='bad'
    for update in [{'sdk':2},{'services':['camera']},{'entry':'../index.html'},{'layout':'speech'}]:
        manifest.write_text(json.dumps({**meta,**update}))
        try:
            build(bad,out)
        except ValueError:
            continue
        raise AssertionError(update)
print('Three reproducible packages, four incompatible manifests rejected')

from stage_games import stage
with TemporaryDirectory() as tmp:
    target=Path(tmp)
    package=build(root/'examples/skriv-svaret',target)
    dest=target/'tv-output'
    try:
        stage([package,package],dest)
    except ValueError:
        assert not dest.exists()
    else:
        raise AssertionError('duplicate did not fail')
    stage([package],dest)
    catalog=json.loads((dest/'tv/catalog.json').read_text(encoding='utf-8'))
    assert [r['id'] for r in catalog['games']].count('skriv-svaret')==1
    assert (dest/'games/skriv-svaret/index.html').is_file()
    assert (dest/'games/hej-banan/index.html').is_file()
    print('Staging passed, duplicate rollback passed')
