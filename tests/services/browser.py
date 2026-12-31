"""Loopback-only test of the actual controller build and TV pages."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[2]

def route(req):
    path = req.request.url.split('https://localhost/',1)
    if len(path)==2:
        file = (root / path[1].split('?')[0]).resolve()
        if file.is_relative_to(root) and file.is_file():
            return req.fulfill(path=file)
    req.abort()

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    tv = browser.new_page()
    phone = browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,service_workers='block')
    errors = []
    for page in [tv,phone]:
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.route('**/*',route)
    tv.add_init_script('window.KuttiRemote={layout:x=>window.packet=JSON.parse(x)}')
    phone.goto('https://localhost/remote/index.html')
    phone.evaluate("""()=>{window.sent=[];socket={readyState:1,send:v=>sent.push(v)};
      document.body.classList.add('online');connectionPanel(false)}""")
    def load(game):
        tv.goto('https://localhost/'+game+'/index.html')
        packet=tv.evaluate('packet')
        phone.evaluate('p=>{mode(p.game);remote.layout(p)}',packet)
        return packet
    def write_one():
        box=phone.locator('#sketch canvas').bounding_box()
        x=box['x']+box['width']/2
        phone.mouse.move(x,box['y']+40)
        phone.mouse.down()
        phone.mouse.move(x,box['y']+box['height']-40,steps=15)
        phone.mouse.up()
        phone.wait_for_function("sent.at(-1)?.endsWith(':1')",timeout=3500)
        tv.evaluate('x=>KuttiController.press(x,1)',phone.evaluate('sent.pop()'))
    ink=load('games/skriv-og-gaet')
    write_one()
    assert tv.inner_text('figure b')=='1'
    assert phone.is_visible('#sketch nav')
    tv.add_init_script('Math.random=()=>0')
    load('examples/skriv-svaret')
    assert phone.is_hidden('#sketch nav')
    assert tv.inner_text('strong')=='1 + 0'
    write_one()
    assert tv.inner_text('output')=='✓'
    tv.reload()
    assert tv.inner_text('output')=='★ 1'
    word=load('games/vanakkam')
    assert phone.is_hidden('#sketch') and phone.is_visible('#speak')
    phone.wait_for_function("document.querySelector('#speak').getAttribute('aria-label')==='Sig Vanakkam' && !document.querySelector('#speak').disabled",timeout=5000)
    tv.evaluate("()=>KuttiController.press('p'+packet.round+':10',1)")
    assert tv.inner_text('#feedback')=='Flot klaret!'
    tv.evaluate("()=>KuttiController.press('p'+packet.round+':11',1)")
    assert tv.inner_text('#feedback')=='Prøv igen'
    assert not errors,errors
    print('Browser passed: drawing, shared math, local score, controller swap and voice feedback')
    browser.close()
