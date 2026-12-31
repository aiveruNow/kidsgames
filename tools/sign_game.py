"""Wrap a reviewed development archive for the TV test installer."""
import argparse
import subprocess
from pathlib import Path
from game_package import read_package

def sign(source, key, output):
    meta, files = read_package(source)
    if 'cover.svg' not in files or source.stat().st_size > 32*1024**2:
        raise ValueError('Missing cover or package too large')
    data = source.read_bytes()
    signature = subprocess.run(['openssl','dgst','-sha256','-sign',str(key)],
                               input=data, capture_output=True, check=True).stdout
    if len(signature) != 384:
        raise ValueError('Use RSA 3072')
    with output.open('xb') as stream:
        stream.write(b'KPG1'+signature+data)

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ('source','key','output'):
        parser.add_argument(name,type=Path)
    args = parser.parse_args()
    sign(args.source,args.key,args.output)
