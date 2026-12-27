import fs from 'node:fs'
import {newProject,projectBundle} from './src/projects.js'
import {spec,study,pass} from './src/tolerance-core.js'
import {benchmarkHorizon,benchmarkTable,benchmarkSummary,horizons} from './src/track-benchmark.js'
import {demoOutlet,options} from './src/compliant-tube.js'
import {experiment,inputs} from './src/impact-core.js'
import {twinConfig,syntheticTwin} from './src/twin.js'
import {matchRobots,readMatch,matchTable} from './src/match.js'
const dir='outputs/research/'
fs.mkdirSync(dir,{recursive:true})
const write=(f,data)=>fs.writeFileSync(dir+f,data)
const csv=(f,rows)=>write(f+'.csv',rows.map(r=>r.join(',')).join('\n')+'\n')
const tracks=JSON.parse(fs.readFileSync('instruments/motion.json'))
const q=new URLSearchParams()
const benchmarks=[false,true].flatMap(g=>horizons.map(h=>benchmarkHorizon(tracks,h,g)))
csv('forecast-tracks',benchmarkTable(benchmarks))
csv('forecast-summary',benchmarkSummary(benchmarks))
csv('sources',[['file','group','source_url','author','license'],...tracks.map(t=>[t.name,t.group,t.url,'Smita Sontakke','CC0'])])
csv('P2.8_data10',[['time_s','x_um','y_um'],...tracks[5].samples])
csv('simulated-speed-matches',matchTable(matchRobots(readMatch(q)),readMatch(q)))
const s=spec(q),a=study(s)
csv('simulated-stroke',[['pair','initial_frequency_hz','proposed_frequency_hz','initial_mm','proposed_mm','initial_in_band','proposed_in_band'],...a.y.map((y,i)=>[i+1,a.inputs[i][3],a.changed[i][3],y,a.z[i],+pass(y,s),+pass(a.z[i],s)])])
const data=experiment(inputs(q))
csv('simulated-stops',[['time_s','linear_travel_mm','progressive_travel_mm','linear_force_mN','progressive_force_mN'],...data.linear.seq.map((r,i)=>[r[0],r[2],data.progressive.seq[i][2],r[4],data.progressive.seq[i][4]])])
csv('simulated-outlet',[['time_s','outlet_ul_s'],...demoOutlet(options(q))])
const sensor=syntheticTwin(twinConfig(q))
csv('simulated-sensor',[['time_s','x','raw'],...sensor.rows])
write('capsule-project.json',projectBundle(newProject('Capsule reliability',4)))
write('forecast-project.json',projectBundle(newProject('Forecast transfer',5)))
write('README.md',`# MicroMotion Studio 17 study files

Import either project JSON from Research projects. This creates a separate browser-local project. Open WALKTHROUGH.md for the experiment sequence.

## Measurements

Smita Sontakke's 20 CC0 artificial microswimmer tracks are the source of the forecast tables. sources.csv identifies the files. P2.8_data10.csv is one processed trajectory ready for Trajectory fit. The reported forecast errors are new analyses from MicroMotion. No capsule or hardware performance is inferred from these tracks.

Forecast rows cover four horizons and two cross-validation splits. Positive gain means lower average error with ridge regression. The 95% intervals are percentiles of 4,000 bootstrap resamples of the track-level errors, seed 8388. Group labels indicate two experimental conditions. Correlations between files can make this interval optimistic.

## Synthetic cases

- simulated-stroke.csv compares paired free-stroke simulations with all parameters varying by ±5% against the same plan with drive frequency variation halved. The target is ${s.target} ± ${s.band} mm. Seed ${s.seed}. ${a.before.rate*s.n} and ${a.after.rate*s.n} of ${s.n} pairs fall inside the specification.
- simulated-stops.csv uses a different rig with contact. Force traces sampled every 0.5 ms can miss peaks seen by the 10 µs solver.
- simulated-speed-matches.csv screens eight active concepts at 32 ± 3 µm/s.
- simulated-outlet.csv contains the artificial outlet signal for Compliant channel. The true area compliance is 0.16 per kPa and the time constant is 120 ms.
- simulated-sensor.csv is a helical swimmer demo for Sensor twin. Use raw, reference points (${sensor.points.slice(0,2).join(', ')}) and (${sensor.points.slice(2).join(', ')}). The imposed delay is two samples. Imported files retain CSV provenance.

## Reproduction

In the separate source archive with dependencies installed, run node research-pack.mjs. Run npm run test:research for numerical and data checks. For the source and offline launch instructions see WALKTHROUGH.md and START-HERE.txt in the offline download.
`)
fs.copyFileSync('WALKTHROUGH.md',dir+'WALKTHROUGH.md')
