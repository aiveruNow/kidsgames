"""Generate a fresh TV content tree from reviewed, trusted SDK v1 game packages."""
import argparse
import json
import shutil
import tempfile
from pathlib import Path
from game_package import ROOT,read_package

def stage(artifacts, output):
    output=output.resolve()
    if output.exists() or any(output.is_relative_to(ROOT/d) for d in ('games','tv','shared')):
        raise ValueError('Use a new folder outside the source trees')
    catalog=json.loads((ROOT/'tv/catalog.json').read_text(encoding='utf-8'))
    if catalog['schema']!=1 or 'kuttiplay.js' not in catalog['shared']:
        raise ValueError('Expected SDK v1 TV catalog')
    rows={row['id']:row for row in catalog['games']}
    seen=set()
    output.parent.mkdir(exist_ok=True,parents=True)
    with tempfile.TemporaryDirectory(dir=output.parent) as tmp:
        target=Path(tmp)/'staged'
        for name in ('shared','tv'):
            shutil.copytree(ROOT/name,target/name)
        for artifact in artifacts:
            meta,files=read_package(artifact)
            game=meta['id']
            if game in seen or game==catalog['featured'] or game=='regneliv':
                raise ValueError('Duplicate or reserved game ID')
            if 'cover.svg' not in files:
                raise ValueError('Missing cover.svg')
            if game in rows:
                current=ROOT/'games'/game/'manifest.json'
                if not current.exists() or json.loads(current.read_text(encoding='utf-8'))['id']!=game:
                    raise ValueError('Cannot replace legacy game')
            seen.add(game)
            rows[game]={key:meta[key] for key in ('id','title','section','version')}
            rows[game]['cover']='cover.svg'
            for name,data in files.items():
                dest=target/'games'/game/name
                dest.parent.mkdir(parents=True,exist_ok=True)
                dest.write_bytes(data)
        for game in rows.keys()-seen:
            shutil.copytree(ROOT/'games'/game,target/'games'/game)
        catalog['games']=list(rows.values())
        (target/'tv/catalog.json').write_text(json.dumps(catalog,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
        target.rename(output)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('artifacts',type=Path,nargs='+')
    parser.add_argument('--out',type=Path,required=True)
    args=parser.parse_args()
    stage(args.artifacts,args.out)
