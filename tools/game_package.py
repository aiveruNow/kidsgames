"""Build deterministic development packages for SDK v1, no signing or installation."""
import argparse
import hashlib
import json
from pathlib import Path
import re
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
SERVICES = {'connect','controller','audio','speech','handwriting','math','multiplayer','storage'}
ALLOWED = {'.html','.css','.js','.json','.svg','.webp','.png','.jpg','.wav','.mp3','.ogg','.woff2'}

def allowed(name):
    return Path(name).suffix in ALLOWED and re.fullmatch(
        r'[a-zA-Z0-9_-]+(/[a-zA-Z0-9_-]+)*[.][a-z0-9]+',name)

def validate(meta, expected_id):
    if meta['id'] != expected_id or not re.fullmatch('[a-z0-9][a-z0-9-]{0,79}',meta['id']):
        raise ValueError('Invalid game ID')
    for field in ('title','section'):
        if not isinstance(meta.get(field),str) or not 1<=len(meta[field].strip())<=80:
            raise ValueError('Missing title or section')
    if meta['schema']!=1 or meta['sdk']!=1 or not re.fullmatch(r'\d+\.\d+\.\d+',meta['version']):
        raise ValueError('Unsupported schema, SDK or version')
    services=meta['services']
    if not isinstance(services,list) or not set(services)<=SERVICES or len(set(services))!=len(services):
        raise ValueError('Unknown or duplicate service')
    required={'ink':'handwriting','speech':'speech','numbers':'controller'}
    if not {'controller','connect',required.get(meta['layout'])}<=set(services):
        raise ValueError('Missing service or unsupported layout')
    if meta['entry']!='index.html':
        raise ValueError('Missing entry')

def read_package(artifact):
    # Validate in memory. Never unpack archive paths onto the filesystem.
    files={}
    total=0
    with ZipFile(artifact) as archive:
        for info in archive.infolist():
            name=info.filename
            total+=info.file_size
            if (not allowed(name) or name in files or info.file_size>16*1024**2
                    or total>64*1024**2 or len(files)>=2048):
                raise ValueError('Invalid package entry')
            files[name]=archive.read(info)
    meta=json.loads(files['manifest.json'])
    validate(meta,meta['id'])
    if b'../../shared/kuttiplay.js' not in files.get('index.html',b''):
        raise ValueError('Missing entry or SDK')
    return meta,files

def build(folder, output):
    if folder.is_symlink() or (folder/'manifest.json').is_symlink():
        raise ValueError('Symlink')
    meta = json.loads((folder/'manifest.json').read_text(encoding='utf-8'))
    validate(meta,folder.name)
    files={}
    total=0
    for path in sorted(folder.rglob('*')):
        if path.is_symlink():
            raise ValueError('Symlink')
        if path.is_dir():
            continue
        name=path.relative_to(folder).as_posix()
        if not path.is_file() or not allowed(name):
            raise ValueError('Invalid file '+name)
        size=path.stat().st_size
        total+=size
        if len(files)>=2048 or size>16*1024**2 or total>64*1024**2:
            raise ValueError('Package limit')
        files[name]=path.read_bytes()
    if meta['entry']!='index.html' or 'index.html' not in files:
        raise ValueError('Missing entry')
    if b'../../shared/kuttiplay.js' not in files['index.html']:
        raise ValueError('Missing SDK')
    output.mkdir(exist_ok=True,parents=True)
    artifact=output/(meta['id']+'-'+meta['version']+'.kpg')
    with ZipFile(artifact,'w') as archive:
        for name,data in files.items():
            archive.writestr(ZipInfo(name),data,compress_type=ZIP_DEFLATED)
    return artifact

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folders',type=Path,nargs='+')
    parser.add_argument('--out',type=Path,default=ROOT/'dist')
    args=parser.parse_args()
    for folder in args.folders:
        artifact=build(folder,args.out)
        print(hashlib.sha256(artifact.read_bytes()).hexdigest(),artifact)
