import {readFileSync} from 'node:fs'
export const routes=[
  [
    "/validation",
    "Design search",
    "Compare capsule stroke under matched input variation.",
    1
  ],
  [
    "/validation/replay",
    "Colab replay",
    "Regenerate a selected candidate and check its score.",
    3
  ],
  [
    "/validation/calibration",
    "Free-decay calibration",
    "Estimate damping and stiffness from a release trace.",
    6
  ],
  [
    "/validation/contact",
    "Contact simulator",
    "Inspect motion and force against a compliant stop.",
    7
  ],
  [
    "/validation/signal",
    "Signal quality",
    "Fit driven traces from a device, CSV or test signal.",
    2
  ],
  [
    "/validation/trials",
    "Bench trials",
    "Randomise three designs and compare paired results.",
    4
  ],
  [
    "/validation/swimmer",
    "Magnetic swimmer",
    "Fit a frequency sweep and estimate step-out.",
    5
  ],
  [
    "/validation/record",
    "Study record",
    "Export a snapshot of the current session.",
    8
  ]
]
const template=readFileSync(new URL('./validation.html',import.meta.url),'utf8')
export function validation(n){
 const [,name,desc]=routes.find(x=>x[3]===n)
 return `<div id="ml26">
 <aside id="rail"><a href="/labs/testing" class="back">← Bench testing</a>
 <h2>Validation lab</h2>
 <div class="instruments" aria-label="Instruments"><a href="/validation" data-panel="1" data-description="Compare capsule stroke under matched input variation."><span>01</span>Design search</a>
<a href="/validation/replay" data-panel="3" data-description="Regenerate a selected candidate and check its score."><span>02</span>Colab replay</a>
<a href="/validation/calibration" data-panel="6" data-description="Estimate damping and stiffness from a release trace."><span>03</span>Free-decay calibration</a>
<a href="/validation/contact" data-panel="7" data-description="Inspect motion and force against a compliant stop."><span>04</span>Contact simulator</a>
<a href="/validation/signal" data-panel="2" data-description="Fit driven traces from a device, CSV or test signal."><span>05</span>Signal quality</a>
<a href="/validation/trials" data-panel="4" data-description="Randomise three designs and compare paired results."><span>06</span>Bench trials</a>
<a href="/validation/swimmer" data-panel="5" data-description="Fit a frequency sweep and estimate step-out."><span>07</span>Magnetic swimmer</a>
<a href="/validation/record" data-panel="8" data-description="Export a snapshot of the current session."><span>08</span>Study record</a></div>
 <label class="compact"><select id="route" aria-label="Instrument"><option value="1">01 · Design search</option><option value="3">02 · Colab replay</option><option value="6">03 · Free-decay calibration</option><option value="7">04 · Contact simulator</option><option value="2">05 · Signal quality</option><option value="4">06 · Bench trials</option><option value="5">07 · Magnetic swimmer</option><option value="8">08 · Study record</option></select></label>
 <div class="labnote">Educational models<br>Hardware validation pending</div></aside>
 <div class="labmain"><div class="lhead"><h1 id="vtitle">${name}</h1><p id="vdesc">${desc}</p></div><div id="notice" role="alert" hidden></div>
 ${template.replace('id="view'+n+'" hidden','id="view'+n+'"')}
 </div></div><script type="module" src="/validation.js"></script>`
}
