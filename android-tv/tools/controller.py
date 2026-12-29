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
assert len(page.encode()) < 131072
Path(sys.argv[1]).write_text(page)
