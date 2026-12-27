import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { audit, sizes } from './src/batch-core.js'

// Extract the actual numerical declarations, including their nested functions,
// without invoking UI startup or maintaining a parallel copy of the model.
const source = readFileSync(new URL('./public/validation.js', import.meta.url), 'utf8')
const tree = ts.createSourceFile('validation.js', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS)
assert.equal(tree.parseDiagnostics.length, 0)
const wanted = new Set(['engine', 'traceEngine', 'benchEngine', 'helixEngine', 'replayEngine', 'simulate', 'identify'])
const kernels = {}
function find(node) {
  if (ts.isFunctionDeclaration(node) && wanted.has(node.name?.text)) {
    const name = node.name.text
    assert.ok(!kernels[name], 'Ambiguous numerical function ' + name)
    kernels[name] = new Function('"use strict";return (' + node.getText(tree) + ')')()
  }
  ts.forEachChild(node, find)
}
find(tree)
for (const name of wanted) assert.ok(kernels[name], 'Missing numerical function ' + name)

const counts = {}
function test(group, fn) {
  fn()
  counts[group] = (counts[group] ?? 0) + 1
}
function close(actual, expected, tolerance) {
  assert.ok(Math.abs(actual - expected) <= tolerance, actual + ' expected within ' + tolerance + ' of ' + expected)
}
const { simulate, identify } = kernels
const design = kernels.engine(), trace = kernels.traceEngine(), bench = kernels.benchEngine()
const replay = kernels.replayEngine(), helix = kernels.helixEngine()
const reference = JSON.parse(readFileSync(new URL('./src/reference23.json', import.meta.url)))
const models = [design.A, design.B, [2,32,.24,19,14]]

test('design', () => {
  const uniform = design.compare(design.fixture[0],8388)
  const damping = design.compare(design.fixture[2],8388)
  assert.deepEqual([uniform.x.k,uniform.y.k,damping.x.k,damping.y.k], [9093,15526,16337,14108])
  assert.ok(uniform.low > 0 && damping.high < 0)
  for (const r of [uniform,damping]) assert.equal(r.gain-r.loss, r.y.k-r.x.k)
})
test('design', () => {
  const best = design.optimise(8388,design.fixture[2])
  assert.equal(best.total,12870)
  assert.deepEqual(best.v,models[2])
  close(Math.min(...best.rows.map(r => r[2])),95.91,.005)
})

for (let n = 4; n <= 80; n++) for (let phase = 0; phase < 11; phase++) test('sine', () => {
  // Crossing zero on a sample must not be mistaken for clipping.
  const data = Array.from({length:14*n+1}, (_,i) => [
    i/(n*21), 8+.001*i+.935*Math.sin(2*Math.PI*(i/n+phase/11))
  ])
  const fit = trace.inspect(data,21)
  assert.deepEqual(fit.warnings,[])
  close(fit.stroke,.935,1e-7)
  close(fit.drift,.001*n*21,1e-7)
})
for (const fault of ['fade','clip','flat','distorted','off']) test('signal', () => {
  const fit = trace.inspect(trace.synth(fault,21),21)
  assert.ok(fit.warnings.length)
  if (fault === 'distorted') close(fit.stroke,.935,.005)
})
for (const n of [4,5,11,18]) test('signal', () => {
  const data = trace.synth('clean',21)
  for (let i=482;i<482+n;i++) data[i][1]=data[481][1]
  assert.ok(trace.inspect(data,21).warnings.length)
})
test('signal', () => {
  const data = trace.synth('clean',21)
  const csv = 'time_s,position_mm\r\n'+data.join('\r\n')
  assert.deepEqual(trace.parse(csv),data)
  for (const bad of ['time_ms,position_mm','time_s,position_m']) {
    assert.throws(() => trace.parse(csv.replace('time_s,position_mm',bad)))
  }
  assert.throws(() => trace.parse(csv.replace('0,8','0,NaN')))
  assert.throws(() => trace.inspect(data,0))
  assert.throws(() => trace.inspect(data.slice(0,48),21))
  assert.throws(() => trace.inspect(data.slice(0,250).concat(data.slice(265)),21))
  data[512][1]+=4
  const result = trace.inspect(data,21)
  assert.equal(result.peakIndex,512)
  assert.ok(result.warnings.length)
  data[45][0]=data[44][0]
  assert.throws(() => trace.inspect(data,21))
})

const read = r => replay.read(JSON.stringify(r))
test('replay', () => {
  const result = read(reference)
  assert.deepEqual(result.chosen,models[1])
  assert.deepEqual([result.replay,result.base,result.test],[1941,9093,15526])
  assert.deepEqual(read(result),result)
  assert.equal(read({...reference,hits:1942}).replay,1941)
  for (const change of [{index:-1},{hits:2049},{chosen:models[0]},{job:{...reference.job,unrecognised:1}}]) {
    assert.throws(() => read({...reference,...change}))
  }
  const edge = read({...reference,index:0,job:{...reference.job,spread:0,target:1.037538759721477}})
  assert.ok(edge.nearBoundary>0)
})
for (const [size,[count]] of sizes.entries()) for (const index of [0,count-1]) {
  for (const seed of [0,4294967295]) for (const spread of [0,5,50]) test('replay', () => {
    const result = {...reference,index,hits:0,job:{...reference.job,locked:[true,false,true,false,false],seed,size,spread}}
    const a = audit(result), b = read(result)
    assert.deepEqual(a.selected.v,b.chosen)
    assert.deepEqual([a.start.hits,a.selected.hits,a.replay],[b.base,b.test,b.replay])
  })
}

for (const n of [6,12,24,60,120]) for (const seed of [8388,21,1001]) test('bench', () => {
  const plan = bench.plan(seed,n)
  for (let i=0;i<n;i+=6) {
    const orders = plan.slice(i,i+6).map(s=>s.split(',').at(-1))
    assert.deepEqual(orders.sort(),['ABC','ACB','BAC','BCA','CAB','CBA'])
  }
  const blank = bench.csv(seed,n,false)
  assert.throws(() => bench.parse(blank))
  const sheet = blank.replaceAll(',,,',',FAIL,NA,.94')
  const {totals,pairs} = bench.parse(sheet)
  assert.deepEqual([totals[0].fails,totals[1].missing,totals[2].hits],[n,n,n])
  assert.equal(pairs[0].wins,n)
  assert.equal(pairs[0].p,6*2**(-n))
  assert.equal(pairs[1].p,null)
  assert.deepEqual([totals[1].low,totals[1].high],[0,100])
  for (const bad of [sheet.replace('.94','940'),sheet.replace(',2,',',1,'),sheet.replace('NA','NaN')]) {
    assert.throws(() => bench.parse(bad))
  }
})

let worstRefinement = 0
for (const v of models) {
  const [grams,k,zeta,f,force] = v
  const m = grams/1000, omega = Math.sqrt(k/m), w = 2*Math.PI*f
  // Dimensional steady-state response of the oscillator with no contact.
  const amplitude = force/Math.hypot(k-m*w*w,2*zeta*Math.sqrt(k*m)*w)
  for (const gap of [.3,.6,1,3]) for (const stiffness of [15,65,180]) test('contact', () => {
    const r = simulate(v,gap,stiffness,.025), fine = simulate(v,gap,stiffness,.025,2)
    close(r.amp,fine.amp,.001)
    worstRefinement = Math.max(worstRefinement,Math.abs(r.amp-fine.amp))
    for (const s of [r,fine]) {
      assert.ok(s.energyLost>=0 && Math.abs(s.residual)<.001*s.energyIn)
      assert.ok(s.contact>=0 && s.contact<=1)
      assert.ok(s.points.every(([t,x,y,p])=> t>=0 && t<=1 && p>=0 && (x>y || p===0)))
      if (gap===3) {
        assert.equal(s.load,0)
        close(s.amp,amplitude,.0001)
      } else if (gap<=.6) assert.ok(s.load>0)
    }
  })
  for (const phase of [0,1,2]) test('decay', () => {
    const data = Array.from({length:251},(_,i)=>{
      const t=(i+.04*Math.sin(i+phase))/500
      return [t,8+.35*t+Math.exp(-zeta*omega*t)*Math.cos(omega*Math.sqrt(1-zeta*zeta)*t)+.004*Math.cos(4*i+phase)]
    })
    const a = identify(data)
    assert.deepEqual(a.warnings,[])
    close(a.zeta,zeta,.003)
    close(a.kOverMass/(k/m),1,.004)
  })
}
test('decay', () => {
  assert.throws(()=>identify(Array.from({length:80},(_,i)=>[i/100,1+i*.05])))
  assert.ok(identify(trace.synth('clean',21)).warnings.length)
  assert.throws(()=>simulate(models[0],-.1,65,.02))
})

// Test sparse sweeps over five decades, including the 24.86 Hz local-minimum regression.
const frequencies=[.1,.2,.3,.4,.5,1,2,3,4,5,10,20,25,30,40,100,400,1000,3000,5000,10000]
for (let i=0;i<229;i++) test('helix', () => {
  const fc=.5+.12*i
  const data=frequencies.map(f=>[f,2.5*(f<=fc?f:f-Math.sqrt(f*f-fc*fc))])
  const fit = helix.fit(data)
  close(fit.fc,fc,1e-5)
  close(fit.alpha,2.5,1e-5)
})
test('helix', () => {
  const linear=Array.from({length:8},(_,i)=>[i+1,2*(i+1)])
  const result=helix.fit(linear)
  assert.equal(result.linear,0)
  assert.ok(result.warnings.length)
  assert.throws(()=>helix.parse('frequency_Hz,speed_um_s\n'+linear.reverse().join('\n')))
  close(helix.ref.alpha*helix.response(43.7,helix.ref.fc),127.8,1e-8)
})
console.log('Numerical validation cases:',Object.values(counts).reduce((a,b)=>a+b),counts)
console.log('Largest contact amplitude change on timestep refinement (mm):',worstRefinement)
