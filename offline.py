"""Serve bundled public assets on the loopback interface. Python 3 standard library only."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import io,json,os,webbrowser,threading
from pathlib import Path
from urllib.parse import urlsplit
class Local(SimpleHTTPRequestHandler):
    def json_response(self,data,status):
        body=json.dumps(data).encode()
        self.send_response(status)
        self.send_header('Content-Type','application/json')
        self.send_header('Content-Length',str(len(body)))
        self.end_headers()
        return io.BytesIO(body)

    def end_headers(self):
        self.send_header('Cache-Control','no-store')
        super().end_headers()

    def unavailable(self):
        return self.json_response(dict(offline=True,error='Open the hosted site for this operation.'),503)

    def do_POST(self):
        if urlsplit(self.path).path.startswith('/api/'):
            with self.unavailable() as body:
                self.copyfile(body,self.wfile)
        else:
            self.send_error(405)

    def send_head(self):
        p=urlsplit(self.path).path
        if p=='/api/session':
            return self.json_response(dict(offline=True,signedIn=False),200)
        if p.startswith('/api/') and p not in ('/api/library','/api/tracks'):
            return self.unavailable()
        if p in ('/signin-with-chatgpt','/signout-with-chatgpt'):
            return self.unavailable()
        if p=='/favicon.ico':self.path='/brand.svg'
        elif p not in ('/api/library','/api/tracks') and '.' not in p:
            slug=p.strip('/')
            doc='pages/'+slug+'.html'
            self.path='/index.html' if not slug else '/'+doc if Path(doc).is_file() else '/studio.html'
        return super().send_head()
    def guess_type(self,path):
        if path.endswith(('.js','.mjs')):return 'text/javascript'
        if path.endswith('.webmanifest'):return 'application/manifest+json'
        if path.endswith('.woff2'):return 'font/woff2'
        if path.endswith('.wasm'):return 'application/wasm'
        if path.endswith('.webp'):return 'image/webp'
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
