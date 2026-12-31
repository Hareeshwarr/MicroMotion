// A two-second excerpt from the same calibrated records served by /api/tracks.
// Keep original array indices to deep-link into the trajectory workbench.
import tracks from '../instruments/motion.json' with {type:'json'}
export const excerpt=tracks.map(({name,group,samples},index)=>({name,group,index,samples:samples.slice(0,51)}))
 .filter(t=>t.group==='P2.8').slice(0,8)
export const fieldNote=`<section id="hubNote" aria-labelledby="hubTitle">
 <div class="note-copy">
 <small>Measured data &nbsp; / &nbsp; 25 fps</small>
 <h2 id="hubTitle">How far does a microswimmer move in two seconds?</h2>
 <p>Eight tracks from a soft microchannel start at a common origin. Step through two frames at a time to compare each swimmer’s straight-line displacement.</p>
 <a href="https://doi.org/10.6084/m9.figshare.33424420.v2">Smita Sontakke · Figshare · CC0 ↗</a>
 </div>
 <div class="note-plot">
 <div class="note-row"><select id="hubTrack" aria-label="Measured track">${excerpt.map(({name,index})=>`<option value="${index}">${name.replace('.txt','')}</option>`).join('')}</select><output id="hubDistance" for="hubTrack hubFrame"></output></div>
 <svg viewBox="0 0 300 98" role="img" aria-label="Planar paths from a common origin. The selected path is brighter with a ring around the endpoint.">
 <path d="M10 54H290M150 9V83" stroke="#acbcce" opacity=".42" stroke-dasharray="2 4"/>
 ${excerpt.map(({samples})=>`<g data-points='${JSON.stringify(samples)}'><path fill="none" stroke="currentColor" stroke-width="1.3"/><circle fill="currentColor" r="2"/></g>`).join('')}
 <path d="M14 87v4m0-2h25m0-2v4" fill="none" stroke="currentColor"/><text x="45" y="92" font-size="7.5" fill="currentColor">10 µm</text>
 </svg>
 <div class="note-row"><input id="hubFrame" type="range" min="2" step="2" max="50" value="50" aria-label="Elapsed time"><output id="hubTime" for="hubFrame"></output></div>
 <a href="/research/trajectories" id="hubInspect">Analyse this track ↗</a>
 </div>
</section>`
