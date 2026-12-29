"""Pack the TV catalogue and its existing illustrations for the offline phone UI."""
import json
from pathlib import Path
import sys

home = Path('tv/home/index.html').read_text()
art = Path('tv/home/art.js').read_text()
game_art = art[art.index('function royalCover('):].split('\n}', 1)[0] + '\n}'
hero = home[home.index('<svg class="art"'):].split('</svg>', 1)[0] + '</svg>'
hero = hero.replace('<svg class=', '<svg preserveAspectRatio="xMidYMid slice" class=').replace('0 0 1200 480', '565 20 600 390')
titles = {g['id']:g['title'] for g in json.loads(Path('tv/catalog.json').read_text())['games']}
page = Path('android-tv/connect/controller.html').read_text()
page = page.replace('/* TV_ART */', game_art).replace('<!-- JUNGLE -->', hero)
page = page.replace('/* TITLES */{}', json.dumps(titles, ensure_ascii=False).replace('<', r'\u003c'))
page=page.replace('/* REMOTE_SDK */',Path('android-tv/connect/party.js').read_text()+Path('android-tv/connect/sdk.js').read_text())
page=page.replace('/* REMOTE_CSS */',Path('android-tv/connect/sdk.css').read_text())
# Keep the decoder on the phone when the TV is offline.
import hashlib, tarfile
with open(sys.argv[2], 'rb') as archive:
    if hashlib.sha256(archive.read()).hexdigest() != 'b5299b37917a1fe7a8cab9dd5cc6b8accf82663add80abe5bf7761a921cc6602':
        raise ValueError('Invalid jsQR package')
    archive.seek(0)
    with tarfile.open(fileobj=archive, mode='r:gz') as package:
        js=package.extractfile('package/dist/jsQR.js').read().decode()
        license_text=package.extractfile('package/LICENSE').read().decode()
page=page.replace('/* QR_DECODER */', '/*! jsQR 1.4.0 - '+license_text+' */\n'+js)
assert len(page.encode()) < 524288
Path(sys.argv[1]).write_text(page)
