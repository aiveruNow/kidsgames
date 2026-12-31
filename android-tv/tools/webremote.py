"""Generate the Pages controller from the exact assets packed for Android."""
import hashlib, pathlib, shutil, sys
Path=pathlib.Path
assets=Path(sys.argv[1])
dest=Path("remote")
dest.mkdir(exist_ok=True)
for icon in assets.glob("remote-*.png"):
    shutil.copyfile(icon,dest/icon.name)
(dest/"manifest.webmanifest").write_text((assets/"manifest.webmanifest").read_text().replace('"/','"./'))
page=(assets/"controller.html").read_text()
rtc='\n'.join(Path('android-tv/connect',x+'.js').read_text() for x in ('rtc','phone-rtc','services/handwriting','local-word','speech','draw'))
for old,new in [
    ('<html lang="da">', '<html lang="da"><meta name="referrer" content="no-referrer">'),
    ('"/remote-', '"./remote-'),('"/manifest.', '"./manifest.'),
    ("const storageKey='kuttiplay.pair.v1';",rtc+"\nconst storageKey='kp.connect.17';\nif('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});"),
    ("new WebSocket('ws://'+location.host+'/pad/'+token)","connectRTC(token)"),
    ('Date.now()-lastSeen>5500','ws.readyState===1&&Date.now()-lastSeen>12000'),
    ("replaceState(null,'','/')","replaceState(null,'',location.pathname)"),
    ("!standalone&&saved&&location.pathname==='/'","!standalone&&saved"),
    ("url.protocol!=='http:'||url.hostname!==location.hostname||!url.port||","url.origin!==location.origin||"),
    ("url.pathname!=='/'","url.pathname!==location.pathname"),
    ("if(!token){token=invitation;invitation=''}","if(invitation){token=invitation;invitation=''}"),
    ("if(token&&!paused)invitation=next;\n else {token=next;invitation=''}","token=next;invitation=''")
]:
    if old.startswith(("url.protocol", "url.pathname")) and "function acceptQR(" in page: continue
    assert old in page,old
    page=page.replace(old,new)
import runpy
page=runpy.run_path('tools/tv-picker/inject.py')['inject'](page)
build=hashlib.sha256(page.encode()).hexdigest()[:12]
assert page.count('PAGE_BUILD')==1
(dest/'index.html').write_text(page.replace('PAGE_BUILD',build))
(dest/'version.txt').write_text(build+'\n')
