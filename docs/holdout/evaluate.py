"""Offline validation of the Study decision rule. Run with NumPy. See Protocol.md."""
import numpy as np
import csv,json,hashlib
from pathlib import Path
base=Path(__file__).resolve().parent
src=base/'sources'
def write(name,rows):
 with (base/name).open('w') as f:
  w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
def tracks():
 records=[];blocks=[];ids=[];hashes=set()
 for group,path in [('P2.8','33424420.v2'),('P5','33389575.v1')]:
  m=json.loads((src/(path+'meta.json')).read_text())
  assert m['doi'].endswith(path)
  for i,f in enumerate(m['files']):
   file=src/(str(f['id'])+'.txt')
   assert hashlib.md5(file.read_bytes()).hexdigest()==f['computed_md5']
   if not i:
    assert '0.2802' in file.read_text() and '25 frames' in file.read_text();continue
   assert f['name'].endswith(str(i)+'.txt')
   assert f['computed_md5'] not in hashes
   hashes.add(f['computed_md5'])
   if i<=4:continue
   a=np.loadtxt(file);n=len(a)//25
   z=a[:n*25].reshape(n,25,3)
   ok=np.isfinite(z).all((1,2))&np.isclose(np.diff(z[:,:,0]),.04).all(1)
   assert ok.any()
   ids.extend([len(records)]*int(ok.sum()))
   blocks.extend((z[ok,:,1:]-z[ok,:1,1:])*.2802)
   records.append(dict(group=group,name=f['name'],url=f['download_url'],samples=len(a),blocks=int(ok.sum()),invalid=int((~ok).sum()),tail=len(a)%25))
 return records,np.asarray(blocks),np.array(ids)
def noise(z,rho):
 v=z.copy()
 for t in range(1,25):v[:,t]=rho*v[:,t-1]+np.sqrt(1-rho*rho)*z[:,t]
 return 2*v
def statistics(p):
 mean=(p[:,:-2]+p[:,1:-1]+p[:,2:])/3
 dist=np.linalg.norm(mean-mean[:,0:1],axis=-1)
 return dist[:,-1],dist.max(1)
def run():
 files,x,idx=tracks();write('inventory.csv',files)
 print('files samples blocks invalid tail',len(files),*[sum(f[k] for f in files) for k in ['samples','blocks','invalid','tail']])
 rng=np.random.default_rng(2808388)
 x=x.repeat(32,axis=0);idx=idx.repeat(32)
 cal=rng.normal(size=(10000,25,2));test=rng.normal(size=x.shape)
 boot=rng.integers(len(files),size=(2000,len(files)))
 def macro(y):return np.bincount(idx,weights=y)/np.bincount(idx)
 def ci(a):return np.quantile(a[boot].mean(1),[.025,.975]).tolist()
 report=[];details=[];deltas=[];baseline={}
 for mode,rho,drift in [('Independent',0,0),('Correlated',.8,0),('Drift',.8,10),('Shared freeze',0,0)]:
  clean=noise(cal,rho);stop=noise(test,rho);stop[:,:,0]+=drift*np.arange(25)/25
  moving=stop+x
  if mode=='Shared freeze':
   # Negative control: duplicated reading for both hypotheses.
   moving=np.zeros_like(x);stop=np.zeros_like(x)
  for n in (7,13,25):
   a,b=statistics(clean[:,:n])
   loss=statistics(stop[:,:n]);hit=statistics(moving[:,:n])
   for name,k,cut in [('Original',0,2*np.sqrt(-4*np.log(.05)/3)),('Calibrated',0,np.quantile(a,.95)),('Peak',1,np.quantile(b,.95))]:
    tp=hit[k]>cut;fp=loss[k]>cut
    t=macro(tp);f=macro(fp)
    key=dict(mode=mode,seconds=(n-1)/25,method=name)
    if name=='Original':baseline=(t,f)
    else:
     for label,delta in [('Detection',t-baseline[0]),('False alarms',f-baseline[1])]:
      lo,hi=ci(delta);deltas.append(dict(**key,metric=label,change_pp=delta.mean()*100,low_pp=lo*100,high_pp=hi*100))
    line=dict(**key,cut_um=float(cut),sensitivity=t.mean(),false_rate=f.mean(),p28_sens=t[:14].mean(),p5_sens=t[14:].mean(),detected=int(tp.sum()),false_alarms=int(fp.sum()),pairs=len(tp))
    report.append(line)
    if n==13:print(mode,name,*(round(line[k],4) for k in ('cut_um','sensitivity','false_rate')))
    for j,file in enumerate(files):
     details.append(dict(**key,track=file['name'],sens=t[j],false_rate=f[j],pairs=int((idx==j).sum())))
 assert len(files)==20 and len(report)==36 and len(details)==720
 write('results.csv',report);write('per-track.csv',details);write('paired.csv',deltas)
 data=dict(rows=report,deltas=deltas,files=files,byfile=details)
 (base/'analysis.json').write_text(json.dumps(data,separators=(',',':')))
if __name__=='__main__':run()
