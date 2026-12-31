"""Loopback simulator. Serve only the reviewed demo pages and their assets."""
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
import mimetypes, json, sys
from game_package import read_package
from pathlib import Path
from urllib.parse import urlsplit

ROOT=Path(__file__).resolve().parents[1]
GAMES=('games/vanakkam/','games/skriv-og-gaet/','examples/skriv-svaret/')

packages={}

def load(paths):
    loaded={}
    for path in paths:
        meta,files=read_package(path)
        key='games/'+meta['id']
        if key in loaded:
            raise ValueError('Select one version per game')
        loaded[key]=(meta,files)
    return loaded

def preview(name):
    if name=='/catalog':
        rows=[(k,v[0]['title']) for k,v in packages.items()] if packages else [
            (d[:-1],json.loads((ROOT/d/'manifest.json').read_text())['title']) for d in GAMES]
        return 'application/json',json.dumps(rows).encode()
    if name=='/':
        return 'text/html',(ROOT/'tests/services/preview.html').read_bytes()
    if not name.startswith('/preview/'):
        raise FileNotFoundError()
    path=name[len('/preview/'):]
    if '..' in path:
        raise FileNotFoundError()
    file=(ROOT/path).resolve()
    if packages and path.startswith('games/'):
        parts=path.split('/',2)
        key='/'.join(parts[:2])
        if len(parts)!=3 or key not in packages or parts[2] not in packages[key][1]:
            raise FileNotFoundError()
        data=packages[key][1][parts[2]]
    else:
        if not (path.startswith('remote/') or path=='shared/kuttiplay.js' or
                (not packages and path.startswith(GAMES))):
            raise FileNotFoundError()
        if not file.is_relative_to(ROOT) or not file.is_file():
            raise FileNotFoundError()
        data=file.read_bytes()
    if path=='remote/index.html':
        html=data.decode()
        start=html.rindex('\nfunction connect(){')
        html=html[:start]+"""
window.mode=mode; window.remote=remote;
window.useSimulator=s=>{
 socket=s;
 document.body.classList.add('online');
 connectionPanel(false);
 el('status').textContent='Test';
};
</script></html>"""
        data=html.replace("if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});",'').encode()
    elif path.endswith('/index.html'):
        stub=b'<script>window.KuttiRemote={layout:v=>parent.applyLayout(JSON.parse(v))}</script>'
        data=data.replace(b'<script src="../../shared/kuttiplay.js">',stub+b'<script src="../../shared/kuttiplay.js">')
    return mimetypes.guess_type(path)[0] or 'application/octet-stream',data

class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        try:
            kind,data=preview(urlsplit(self.path).path)
        except FileNotFoundError:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header('Content-Type',kind+('; charset=utf-8' if kind=='text/html' else ''))
        self.send_header('Content-Security-Policy',"connect-src 'self'; frame-ancestors 'self'")
        self.send_header('Cache-Control','no-store')
        self.end_headers()
        self.wfile.write(data)

if __name__=='__main__':
    packages=load(sys.argv[1:])
    with ThreadingHTTPServer(('127.0.0.1',8765),Handler) as server:
        print('http://127.0.0.1:8765')
        server.serve_forever()
