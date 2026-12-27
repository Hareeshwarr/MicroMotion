import assert from 'node:assert/strict'
import {W,H,dt,environment,swarm} from './src/swarm-engine.js'
const cfg={seed:8388,count:72,flow:12,speed:45,diffusion:.6,cohesion:.35,noise:.25,
 obs:[[185,111,65],[337,196,51],[435,72,48]],target:[554,135,26]}
const t0=performance.now()
const e=environment(cfg),t1=performance.now()
assert(e.converged&&e.residual<=1e-5&&e.reachable)
assert.deepEqual([e.cols,e.rows],[121,55])
for(let i=0;i<e.mask.length;i++){
 assert(Number.isFinite(e.u[i]+e.v[i]))
 if(!e.mask[i]){
  assert.equal(e.dist[i],Infinity);assert.equal(e.u[i],0)
 }else if(e.dist[i])assert(e.dist[e.next[i]]<e.dist[i])
}
const reverse=environment({...cfg,flow:-cfg.flow})
for(let i=0;i<e.mask.length;i++){
 assert(Math.abs(e.u[i]+reverse.u[i])<1e-5)
 assert(Math.abs(e.v[i]+reverse.v[i])<1e-5)
}
const sim=(c,env,mode,check=false)=>{
 const g=swarm(c,env,mode)
 let r
 for(let k=1;k<=400;k++){
  const p=g.step()
  assert.equal(p.time,k*dt)
  assert(!r||p.hit>=r.hit&&p.contacts>=r.contacts)
  if(check)for(let i=0;i<c.count;i++){
   const x=g.x[i],y=g.y[i]
   assert(x>=0&&x<=W&&y>=0&&y<=H)
   for(const [a,b,r] of c.obs)assert(Math.hypot(x-a,y-b)>=r-1e-6)
   if(g.arrived[i])assert(Math.hypot(x-c.target[0],y-c.target[1])<=c.target[2]+1e-6)
  }
  r=p
 }
 assert.equal(r.hit,g.arrived.reduce((a,b)=>a+b))
 assert.equal(r.contacts,g.touched.reduce((a,b)=>a+b))
 return r
}
const a=sim(cfg,e,'direct',true),b=sim(cfg,e,'guided',true)
assert(b.hit>=.9*cfg.count&&b.contacts<a.contacts)
assert.deepEqual(b,sim(cfg,e,'guided'))
assert.notDeepEqual(b,sim({...cfg,seed:17},e,'guided'))
const t2=performance.now()
for(let i=0;i<4;i++)for(const mode of ['direct','guided'])sim({...cfg,seed:i},e,mode)
console.log('Pressure + route ms',Math.round(t1-t0),'paired trial ms',Math.round((performance.now()-t2)/4))
console.log('Direct',a,'guided',b)
const empty={...cfg,obs:[],count:2,cohesion:0,noise:0,diffusion:0}
const channel=environment(empty)
assert(channel.u.every(x=>Math.abs(x-cfg.flow)<1e-6))
assert(channel.v.every(y=>Math.abs(y)<1e-6))
const q=swarm(empty,channel,'direct'),start=q.x[0]
q.step({power:0})
assert(Math.abs(q.x[0]-start-dt*cfg.flow)<1e-7)
const still={...empty,flow:0,policy:{cols:60,rows:27,angles:new Float32Array(1620).fill(Math.PI/2)}}
const bath=environment(still),policy=swarm(still,bath,'learned')
const y=policy.y[0]
policy.step()
assert(Math.abs(policy.y[0]-y-dt*cfg.speed)<1e-6)
const frozen=swarm(cfg,e,'direct'),other=swarm(cfg,e,'guided')
for(let i=0;i<300;i++){
 assert.deepEqual(frozen.step({power:0}),other.step({power:0}))
 if(i===150)other.retarget(cfg,e)
}
const edit=swarm(cfg,e,'guided')
edit.step()
const newCfg={...cfg,obs:[[edit.x[0],edit.y[0],30]]}
assert(edit.retarget(newCfg,environment(newCfg))>0)
assert.equal(edit.step().time,2*dt)
const absorb=swarm(still,bath,'direct')
absorb.x.set([554,554]);absorb.y.set([135,135])
assert.equal(absorb.step().hit,2)
absorb.retarget({...still,target:[400,40,10]},bath)
assert.equal(absorb.step().hit,2)
const barrier={...cfg,flow:0,obs:[[290,10,95],[290,180,105]]}
assert.equal(environment(barrier).reachable,false)
const stress={...cfg,noise:1,speed:180,diffusion:35,flow:-35}
sim(stress,environment(stress),'guided',true)
console.log('Pressure, route, motion, diffusion pairing, obstacle, target, policy and edit checks passed')
