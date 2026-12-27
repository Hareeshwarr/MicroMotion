"""Serve bundled public assets on the loopback interface. Python 3 standard library only."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os,webbrowser,threading
from pathlib import Path
from urllib.parse import urlsplit
class Local(SimpleHTTPRequestHandler):
    def do_GET(self):
        p=urlsplit(self.path).path
        if p=='/favicon.ico':self.path='/brand.svg'
        elif p not in ('/api/library','/api/tracks') and '.' not in p:
            slug=p.strip('/')
            doc='pages/'+slug+'.html'
            self.path='/index.html' if not slug else '/'+doc if Path(doc).is_file() else '/studio.html'
        return super().do_GET()
    def guess_type(self,path):
        if path.endswith(('.js','.mjs')):return 'text/javascript'
        if path.endswith('.webmanifest'):return 'application/manifest+json'
        if path.endswith('.woff2'):return 'font/woff2'
        if '/api/' in path.replace('\\','/'):return 'application/json'
        return super().guess_type(path)
if __name__=='__main__':
    os.chdir(Path(__file__).resolve().parent)
    server=ThreadingHTTPServer(('127.0.0.1',8765),Local)
    url='http://127.0.0.1:8765'
    print('MicroMotion is available at',url)
    threading.Timer(.6,lambda:webbrowser.open(url)).start()
    try:server.serve_forever()
    except KeyboardInterrupt:server.server_close()
