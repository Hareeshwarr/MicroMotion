"""Paired fault injection on published centroid tracks, with a synthetic independent reference.
Run from project root. No measured stalls, freezes or second sensors are claimed.
"""
from pathlib import Path
import json, csv
import numpy as np
out=Path(__file__).parent
raw=(out.parent.parent/'instruments'/'Data.html').read_text().split('const sets=',1)[1]
sets,_=json.JSONDecoder().raw_decode(raw)
rng=np.random.default_rng(8388)
windows=[]
for s in sets:
 for track in s['tracks']:
  a=np.array(track['a'])
  assert np.allclose(np.diff(a[:,0]),.04)
  for i in range(0,len(a)-24,25):
   xy=(a[i:i+25,1:]-a[i,1:])*.2802
   windows.append(dict(name=track['name'],start=a[i,0],xy=xy.round(7).tolist()))
xy=np.array([w['xy'] for w in windows])
# The same noise draw is used within a true stop / frozen tracker pair.
noise=rng.standard_normal((len(windows),32,25,2))
summary=[]
data=[]
for last in (6,12,24):
 for sigma in (.5,1,2,4):
  for k in (1,3):
   x=xy[:,None,:last+1,:]
   e=noise[:,:,:last+1,:]*sigma
   def displacement(z):
    return np.linalg.norm(z[:,:,-k:].mean(2)-z[:,:,:k].mean(2),axis=2)
   # Under an ideal stationary reference, squared distance/(2 sigma²/k) is chi-square(2).
   threshold=sigma*np.sqrt(-4*np.log(.05)/k)
   stop=displacement(e)
   freeze=displacement(x+e)
   positive=freeze>threshold
   false=stop>threshold
   row=dict(seconds=last/25,sigma_um=sigma,frames=k,threshold_um=threshold,
        n_pairs=freeze.size,detected=int(positive.sum()),false_alerts=int(false.sum()),
        sensitivity=positive.mean(),false_rate=false.mean(),balanced=(positive.mean()+1-false.mean())/2)
   summary.append(row)
   if sigma==2 and last==12 and k==3:
    for j,w in enumerate(windows):
     w.update(rate=positive[j].mean(),false=false[j].mean(),example=noise[j,0].round(8).tolist())
     for r in range(32):
      data.append([w['name'],w['start'],r,stop[j,r],freeze[j,r],int(false[j,r]),int(positive[j,r])])
    print(row)
    for name in sorted(set(w['name'] for w in windows)):
     print(name,np.mean([w['rate'] for w in windows if w['name']==name]))
assert len(windows)>0 and all(a['n_pairs']==len(windows)*32 for a in summary)
for fn,head,rows in [('pairs.csv',['track','start_s','noise_draw','stop_distance_um','freeze_distance_um','stop_alert','freeze_alert'],data),('summary.csv',list(summary[0]),[list(q.values()) for q in summary])]:
 with (out/fn).open('w') as f:
  writer=csv.writer(f);writer.writerow(head);writer.writerows(rows)
payload=json.dumps(dict(summary=summary,windows=windows),separators=(',',':'))
(out/'study.json').write_text(payload)
if (out/'template').exists():(out/'Fault.html').write_text((out/'template').read_text().replace('STUDYDATA',payload))
