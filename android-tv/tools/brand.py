"""Generate launcher assets from the very same vector used in the animated header."""
from pathlib import Path
import subprocess, sys, ctypes as c
rsvg=c.CDLL('librsvg-2.so.2')
rsvg.rsvg_handle_new_from_data.restype=c.c_void_p
rsvg.rsvg_handle_get_pixbuf.restype=c.c_void_p
res=Path(sys.argv[1])
page=Path('tv/home/index.html').read_text().split('class="brand"',1)[1]
logo=page[page.index('<svg'):page.index('</svg>')+6]
bird=logo.split('<g class="letters"')[0].split('aria-hidden="true">')[1]
def render(target,w,h,body):
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" width="{w*3}" height="{h*3}" viewBox="0 0 {w} {h}"><rect width="{w}" height="{h}" fill="#080e17"/>{body}</svg>'
    data=svg.encode()
    handle=rsvg.rsvg_handle_new_from_data(data,c.c_size_t(len(data)),None)
    if not handle: raise ValueError('Invalid SVG')
    image=rsvg.rsvg_handle_get_pixbuf(c.c_void_p(handle))
    if not image or not rsvg.gdk_pixbuf_save(c.c_void_p(image),str(res/target).encode(),b'png',None,None):
        raise RuntimeError('Could not render logo')
    subprocess.run(['convert',str(res/target),'-resize',f'{w}x{h}',str(res/target)],check=True)
render('drawable-nodpi/icon.png',256,256,'<g transform="translate(30 20) scale(1.3)">'+bird+'</g>')
render('drawable-xhdpi/banner.png',320,180,'<g transform="translate(16 59) scale(.38)">'+logo.split('aria-hidden="true">')[1].split('</svg>')[0]+'</g>')

# Use the same SVG renderer as the launcher for all home-screen icon sizes.
remote=Path('android-tv/connect/remote.svg').read_text().split('>',1)[1].split('</svg>')[0]
for size in (180,192,512):
    render(f'../assets/remote-{size}.png',size,size,f'<g transform="scale({size/512})">{remote}</g>')
