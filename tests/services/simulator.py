"""Run three independent .kpg archives with the local TV/phone bridge."""
import os,sys,threading
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root/'tools'))
import preview
from game_package import build

with TemporaryDirectory() as tmp, sync_playwright() as pw:
    paths=[build(root/name,Path(tmp)) for name in ('examples/skriv-svaret','games/vanakkam','games/skriv-og-gaet')]
    preview.packages=preview.load(paths)
    with preview.ThreadingHTTPServer(('127.0.0.1',0),preview.Handler) as server:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
        page=browser.new_page(viewport={'width':1380,'height':910})
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.set_default_timeout(6000)
        page.goto('http://127.0.0.1:'+str(server.server_port))
        phone=page.frame_locator('#phone')
        tv=page.frame_locator('#tv')
        for game,element,title in [('skriv-svaret','#sketch canvas','Skriv svaret'),('vanakkam','#speak','Vanakkam'),('skriv-og-gaet','#sketch canvas','Skriv og gæt')]:
            page.select_option('select','games/'+game)
            phone.locator(element).wait_for()
            tv.locator('main').wait_for()
            print(title, 'loaded')
        box=phone.locator('#sketch canvas').bounding_box()
        x=box['x']+box['width']/2
        page.mouse.move(x,box['y']+30)
        page.mouse.down()
        page.mouse.move(x,box['y']+box['height']-30,steps=17)
        page.mouse.up()
        tv.locator('figure b:text-is("1")').wait_for()
        assert not errors,errors
        print('Package controller -> TV passed')
        browser.close()
        server.shutdown()
