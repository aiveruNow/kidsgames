from pathlib import Path

def inject(s):
    s=s.replace('</style>',(Path('tools/tv-picker')/'picker.css').read_text()+'</style>',1).replace('</span></header>','''</span><button id="tvOpen" aria-label="Vælg TV"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="2" y="4" width="20" height="14" rx="3"/><path d="M8 21h8"/></svg></button></header>''',1)

    s=s.replace('<section id="lost"',(Path('tools/tv-picker')/'picker.html').read_text()+'<section id="lost"',1).replace('<button id="retry">','<button id="tvChoose">Vælg TV</button>\n<button id="retry">',1)

    s=s.replace('let socket,timer,pulse,attempts=0,lastSeen=0;', 'let socket,timer,pulse,attempts=0,lastSeen=0;\n'+(Path('tools/tv-picker')/'picker.js').read_text())

    s=s.replace("   token=key;","   remember(key);token=key;").replace("    token='';","    screens.delete(token);saveScreens();token='';").replace("   code=fresh;","   if(closed)return;\n   remember(fresh);code=fresh;")

    s=s.replace('Vælg Connect på TV’et, og scan koden for at gemme denne enhed.', 'Åbn Connect på TV’et. Vælg TV for at bruge en pinkode, eller scan QR-koden.')

    return s
