"""Independent analytical cross-check for Gaussian reference noise. Standard library only."""
from math import exp,log,sqrt
from pathlib import Path
import csv,json
d=Path(__file__).parent
data=json.loads((d/'analysis.json').read_text())
def endpoint_variance(n,rho,sigma):
 weights=[-1/3]*3+[0.]*(n-6)+[1/3]*3
 return sigma**2*sum(x*y*rho**abs(i-j) for i,x in enumerate(weights) for j,y in enumerate(weights))
assert abs(endpoint_variance(13,0,2)-8/3)<1e-10
assert abs(endpoint_variance(13,1,2))<1e-10
assert len(data['files'])==20 and sum(f['blocks'] for f in data['files'])==420
rows=[]
for r in data['rows']:
 assert r['pairs']==13440
 if r['mode']=='Shared freeze':assert r['detected']==r['false_alarms']==0
 a=[f for f in data['byfile'] if all(f[k]==r[k] for k in ['mode','seconds','method'])]
 assert len(a)==20
 assert abs(sum(f['sens'] for f in a)/20-r['sensitivity'])<1e-10
 assert abs(sum(f['false_rate'] for f in a)/20-r['false_rate'])<1e-10
 assert sum(round(f['sens']*f['pairs']) for f in a)==r['detected']
 assert sum(round(f['false_rate']*f['pairs']) for f in a)==r['false_alarms']
 if r['mode'] not in ('Independent','Correlated') or r['method']=='Peak':continue
 rho=0 if r['mode']=='Independent' else .8
 v=endpoint_variance(round(r['seconds']*25)+1,rho,2)
 p=exp(-r['cut_um']**2/(2*v))
 cut=sqrt(-2*v*log(.05))
 err=abs(p-r['false_rate'])
 rows.append(dict(rho=rho,seconds=r['seconds'],method=r['method'],cut_um=r['cut_um'],theoretical_cut_5pct_um=cut,predicted_false_rate=p,observed_false_rate=r['false_rate'],gap_pp=100*err))
assert len(rows)==12 and max(r['gap_pp'] for r in rows)<1
with (d/'analytic.csv').open('w') as file:
 w=csv.DictWriter(file,fieldnames=rows[0]);w.writeheader();w.writerows(rows)
print('Maximum gap across 12 checks (pp)',max(r['gap_pp'] for r in rows))
print(rows[8])
