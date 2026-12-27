"""MicroMotion batch search. All inputs use the robot library's display units.
The notebook contains the entire job. It never reads files, credentials or trial data.
"""
import base64
import json
import math
import time
import numpy as np
import jax
import jax.numpy as xp

PI = math.pi


def uniform(seed, shape):
    # Vectorised tolerance-core stream, matching the browser's unsigned operations.
    idx = np.arange(1, math.prod(shape)+1, dtype=np.uint32)
    z = np.uint32(seed) + idx*np.uint32(0x6D2B79F5)
    t = (z ^ (z >> 15)) * (z | 1)
    t = t + ((t ^ (t >> 7)) * (t | 61))
    return ((t ^ (t >> 14)).astype(np.float64) / 4294967296).reshape(shape)


def proposals(spec):
    j = spec['job']
    v = np.array(j['v'], dtype=np.float64)
    lo, hi, step = np.array(spec['limits']).T
    radius = (hi-lo)*j['radius']/100
    first = np.ceil((np.maximum(lo, v-radius)-lo)/step-1e-9)
    last = np.floor((np.minimum(hi, v+radius)-lo)/step+1e-9)
    u = uniform(j['seed'] ^ 0x652AC37, (spec['count']-1, len(v)))
    p = np.round(lo + step*(first+np.floor(u*(last-first+1))), 9)
    return np.vstack([v, np.where(np.array(j['locked']) | (first>last), v, p)])


def diffusion(radius, viscosity, temp=298.15):
    return 1.380649e-23*temp*1e12/(6*PI*viscosity*1e-3*radius*1e-9)


def rotation(f, n):
    return xp.where(f <= n, f, n*n/xp.maximum(1e-16, f+xp.sqrt(xp.maximum(0., f*f-n*n))))


def model(robot, x):
    if robot == 'capsule':
        m, k, z, f, force = x
        n = xp.sqrt(k/(m*.001))/(2*PI)
        return force/k/xp.hypot(1-(f/n)**2, 2*z*f/n), n
    if robot == 'helix':
        f, field, viscosity, pitch, radius = x
        mu = viscosity*.001
        p, r = pitch*1e-6, radius*1e-6
        length = xp.hypot(p, 2*PI*r)
        c, t = p/length, 2*PI*r/length
        ca = 2*PI*mu/(xp.log(2*p/.62e-6)-.5)
        cn = 4*PI*mu/(xp.log(2*p/.62e-6)+.5)
        A = 4*length*(ca*c*c+cn*t*t)+6*PI*mu*4.8e-6
        B = 4*length*(cn-ca)*c*t*r
        D = 4*length*(cn*c*c+ca*t*t)*r*r+8*PI*mu*(4.8e-6)**3
        n = 4e-16*field/(2*PI*(D-B*B/A))
        return 2*PI*B/A*1e6*rotation(f,n), n
    if robot == 'gripper':
        d, length, t, E = x
        k = E*1e9*25e-6*(t/length)**3/4
        return k*d, k
    if robot == 'janus':
        t, v, tau, r, u = x
        speed = v*xp.exp(-t/tau)*2.5/u
        return speed, 2*r*.001*speed/diffusion(r,u)
    if robot == 'catheter':
        tension, r, ei, length = x
        a = tension*length*r/ei
        return a*180/PI, length*2*xp.sin(a/2)**2/xp.where(a==0,1,a)
    if robot == 'tracer':
        r, coating, temp, u, t = x
        D = diffusion(r+coating,u,temp)
        return D, xp.sqrt(4*D*t)
    if robot == 'roller':
        f, r, s, u, field = x
        n = 4e-13*field/(16*PI*PI*u*(r*1e-6)**3)
        return 2*PI*r*s*rotation(f,n), n
    if robot == 'acoustic':
        E, r, C, u = x
        F = 4*PI*(r*1e-6)**3*(2*PI*1e6/1500)*E*C*math.sin(PI/3)*1e12
        return F, F*1e3/(6*PI*u*r)
    if robot == 'chain':
        G, m, N, r, u = x
        N = xp.floor(N+.5)
        F = G*m*N*.001
        return F, F*1e3*(xp.log(2*N)-.5)/(2*PI*u*2*N*r)
    if robot == 'light':
        G, M, r, u = x
        return G*M*.001, 6*PI*u*r*G*M*1e-6
    if robot == 'biohybrid':
        t, v, tau, u = x
        return v*xp.exp(-t/tau)*2.5/u, -v*tau*xp.expm1(-t/tau)*2.5/u
    if robot == 'electric':
        E, M, r, u = x
        return E*M*.001, (r*1e-6)**2*7.08e-10*.45*E*E/50e-6/(3*u*.001)*1e6
    raise ValueError("Unknown robot")


def run(spec, verbose=True):
    if spec['version'] != 'micromotion-batch-1':
        raise ValueError("Incompatible job version")
    job = spec['job']
    start = time.perf_counter()
    backend = jax.default_backend()
    p = proposals(spec)
    lo, hi, step = np.array(spec['limits']).T
    cost = np.floor(1000*np.sum(np.abs(p-job['v'])/step,axis=1)+.5)
    noise = xp.asarray(uniform(job['seed'] ^ 0x2F25A014, (spec['draws'],p.shape[1])),dtype=xp.float32)

    @jax.jit
    def evaluate(v, draws):
        width = xp.abs(v)*job['spread']/100
        left = xp.maximum(xp.asarray(lo,dtype=v.dtype),v-width)
        right = xp.minimum(xp.asarray(hi,dtype=v.dtype),v+width)
        samples = left[:,None,:]+(right-left)[:,None,:]*draws
        y = model(job['robot'], xp.moveaxis(samples, -1, 0))[job['output']]
        e = y-job['target']
        return xp.sum(xp.abs(e)<=job['band'],axis=1), xp.mean(e*e,axis=1)

    # Fixed blocks bound device memory independently of the candidate count.
    if verbose:
        print(jax.devices()[0], '·', spec['count']*spec['draws'], 'training evaluations')
    best = None
    for start_row in range(0,len(p),512):
        hits, mse = jax.device_get(evaluate(xp.asarray(p[start_row:start_row+512], dtype=xp.float32),noise))
        if not np.isfinite(mse).all():
            raise FloatingPointError("Non-finite model response")
        bins = np.floor(1e4*np.sqrt(mse.astype(np.float64))/job['band']+.5)
        idx = int(np.lexsort((cost[start_row:start_row+512],bins,-hits))[0])
        entry = (-int(hits[idx]),float(bins[idx]),cost[start_row+idx],start_row+idx)
        best = entry if best is None else min(entry, best)
    if verbose:
        print("Selected settings",p[best[3]].tolist())
        print("Training hits", -best[0], "of",spec['draws'], "· %.2f s including compilation" % (time.perf_counter()-start))
    return dict(version=spec['version'],job=job,index=best[3],hits=-best[0],backend=backend)


def save_result(result):
    payload = json.dumps(result, separators=(',',':'), allow_nan=False)
    name = "micromotion-"+result["job"]["robot"]+"-result.json"
    with open(name, 'w', encoding='utf8') as stream:
        stream.write(payload)
    print('Result saved to',name)
    from IPython.display import display, HTML
    encoded = base64.urlsafe_b64encode(payload.encode()).decode()
    url = "https://micromotion-lab-studio.hareeshwarr9999.chatgpt.site/compute#batch="+encoded
    display(HTML('<a href="'+url+'" target="_blank" rel="noopener noreferrer">Audit this candidate in MicroMotion ↗</a>'))
    try:
        from google.colab import files
    except ImportError:
        return
    files.download(name)
