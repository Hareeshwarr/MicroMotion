from pathlib import Path
import json,hashlib,subprocess,concurrent.futures
path=Path(__file__).parent/'sources'
path.mkdir(exist_ok=True)
def get(url):
 return subprocess.check_output(['curl','-fsSL','--retry','2','--max-time','30',url])
def source(d):
 for key,url in [('meta','https://api.figshare.com/v2/articles/'+d.replace('.v','/versions/')),('license','https://api.datacite.org/dois/10.6084/m9.figshare.'+d)]:
  f=path/(d+key+'.json')
  if not f.exists():f.write_bytes(get(url))
  if key=='meta':data=json.loads(f.read_text())
  else:print(d,json.loads(f.read_text())['data']['attributes']['rightsList'])
 return data['files']
def retrieve(t):
 f=path/(str(t['id'])+'.txt')
 content=f.read_bytes() if f.exists() else get(t['download_url'])
 assert hashlib.md5(content).hexdigest()==t['computed_md5'],t['name']
 f.write_bytes(content)
 return t['name']
if __name__=='__main__':
 items=sum([source(v) for v in ['33424420.v2','33389575.v1']],[])
 with concurrent.futures.ThreadPoolExecutor(5) as pool:print(list(pool.map(retrieve,items)))
