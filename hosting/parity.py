"""Check an owned staging deployment against local production artefacts."""
import hashlib, json, base64, re, sys, time
import concurrent.futures as pool
import urllib.request as url
from pathlib import Path
base=sys.argv[1].rstrip('/')
assert base.startswith('https://')
folder=Path('dist/preview')
web=folder/'web'
digest=lambda b:'sha256-'+base64.b64encode(hashlib.sha256(b).digest()).decode()
expected=json.loads(re.search(r'const integrity=(.*?);',(web/'sw.js').read_text())[1])
for route in json.loads((folder/'vercel.json').read_text())['rewrites']:
 expected[route['source']]=digest((web/route['destination'][1:]).read_bytes())
expected['/sw.js']=digest((web/'sw.js').read_bytes())
def check(p):
 try:
  with url.urlopen(base+p,timeout=18) as r:
   if r.status!=200:return [p,r.status]
   if digest(r.read())!=expected[p]:return [p,'body mismatch']
   if r.headers.get('X-Content-Type-Options')!='nosniff':return [p,'header mismatch']
   if p.endswith('.wasm') and r.headers.get_content_type()!='application/wasm':return [p,'wasm MIME']
   if r.headers.get_content_type()=='text/html' and "script-src-attr 'none'" not in r.headers.get('Content-Security-Policy',''):return [p,'policy']
 except Exception as e:return [p,str(e)]
with pool.ThreadPoolExecutor(4) as workers:
 pending=list(expected)
 for attempt in range(2):
  errors=list(filter(bool,workers.map(check,pending)))
  if not errors:break
  pending=[p for p,_ in errors]
  time.sleep(1)
print(json.dumps(dict(site=base,paths=len(expected),passed=len(expected)-len(errors),errors=errors),indent=2))
sys.exit(bool(errors))
