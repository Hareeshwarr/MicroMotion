"""Run beside MicroMotion-Capsule.ipynb with JAX and NumPy installed.
The code below uses the numerical functions from that notebook without running
the file download or any Colab UI code. Only use a trusted copy of the notebook.
"""
from pathlib import Path
import csv,json,statistics
folder=Path(__file__).resolve().parent
book=json.loads((folder/'MicroMotion-Capsule.ipynb').read_text())
exec(''.join(book['cells'][1]['source']))
spec=json.loads(''.join(book['cells'][2]['source']).split("json.loads('")[1].split("')")[0])
assert spec['job']['robot']=='capsule' and spec['job']['output']==0
job=spec['job']
def amplitude(v):
    m,k,z,f,force=v.T
    ratio=2*PI*f*np.sqrt(m*.001/k)
    return force/k/np.hypot(1-ratio**2,2*z*ratio)
def hits(v):
    return int(np.count_nonzero(np.abs(amplitude(v)-job['target'])<=job['band']))
rows=[]
for i in range(10):
    seed=213447+9973*i
    job['seed']=seed
    test_seed=998877+3571*i
    # Shared external holdout, separate from the proposal and search streams.
    multiplier=np.random.default_rng(test_seed).uniform(.95,1.05,(16384,5))
    start=hits(multiplier*np.asarray(job['v']))
    for size,(n,d) in enumerate([(512,256),(8192,1024),(65536,2048)]):
        job['size']=size
        spec.update(count=n,draws=d)
        result=run(spec,False)
        v=proposals(spec)[result['index']]
        assert np.all(v*.95>=np.array(spec['limits'])[:,0]) and np.all(v*1.05<=np.array(spec['limits'])[:,1])
        selected=hits(multiplier*v)
        rows.append([seed,test_seed,n,d,result['hits'],result['index'],*v,16384,start,selected,100*selected/16384])
    print(i+1, [round(x[-1],2) for x in rows[-3:]],flush=True)
with (folder/'Search-budgets.csv').open('w',newline='') as f:
    w=csv.writer(f)
    w.writerow('search_seed,holdout_seed,candidates,draws_per_candidate,training_hits,candidate_zero_based,mass_g,stiffness_N_m,damping,frequency_Hz,force_mN,audit_n,baseline_in_band,selected_in_band,selected_pct'.split(','))
    w.writerows(rows)
for i in range(3):
    v=[r[-1] for r in rows[i::3]]
    print(rows[i][2],min(v),statistics.mean(v),max(v))
