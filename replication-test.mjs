import assert from 'node:assert/strict'
import {config,reference,solve,audit,paper,move,exportCSV} from './src/replication-core.js'
const near=(x,y,tol=1e-12)=>assert.ok(Math.abs(x-y)<tol,x+' vs '+y)
const d=audit(reference)
assert.deepEqual(d.stages.map(x=>+x.toFixed(2)),paper.slice(0,4))
near(d.net,.17209143957,2e-8)
assert(d.error>.012&&d.convergence<2e-8&&d.ref)
assert.deepEqual(config(new URLSearchParams('gait=__proto__&D=NaN&stroke=-5&steps=0')),reference)
for(const D of [8,10,12,16])for(const stroke of [1,2,3,4,5])for(const steps of [4,16,64,256]){
 const s={D,stroke,steps,gait:'forward'},r=audit(s)
 assert(r.net>0)
 near(r.frames.at(-1).L,D)
 near(r.frames.at(-1).R,D)
 near(audit({...s,gait:'reverse'}).net,-r.net)
 near(audit({...s,gait:'reciprocal'}).net,0)
 assert.equal(r.ref,D===10&&stroke===4)
 const rows=exportCSV(s,r).split('\n')
 assert.equal(rows.length,4*steps+2)
 assert.equal(rows.at(-1).split(',').at(-1),r.ref?'0.16':'')
 const L=D-stroke,R=D,dL=-.2,dR=.4
 const {x,f,g}=move(L,R,dL,dR)
 // Verify all three displacements by direct mobility multiplication.
 const F=[-f,f-g,g],coords=[-L,0,R]
 const [a,b,c]=coords.map(t=>F.reduce((sum,y,i)=>sum+y*(coords[i]===t?1:1.5/Math.abs(coords[i]-t)),0))
 near(b,x);near(b-a,dL);near(c-b,dR);near(F.reduce((a,b)=>a+b),0)
}
assert.throws(()=>solve({...reference,D:5}))
console.log('Three spheres · 80 geometries/resolutions · correct force balance, reversed and reciprocal strokes. Net',d.net,'vs paper',paper[4])
