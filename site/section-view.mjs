const range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const ribs=range(15,i=>`<path d="M${99+2*i} -44v88" stroke="#14171c" opacity=".68"/><path d="M${100+2*i} -44v88" stroke="#fff" opacity=".48"/>`)
export default `<svg id="cutaway" viewBox="-480 -205 960 410" role="img" aria-label="Longitudinal section of the simulated capsule, with spring, sliding mass, stop and travelling wall">
<defs>
<linearGradient id="steel" x2="0" y2="1"><stop stop-color="#626872"/><stop offset=".11" stop-color="#f8f9fa"/><stop offset=".24" stop-color="#9fa7b0"/><stop offset=".46" stop-color="#4c525a"/><stop offset=".74" stop-color="#24272c"/><stop offset=".96" stop-color="#858e9a"/><stop offset="1" stop-color="#c1c5cd"/></linearGradient>
<linearGradient id="barrel" x2="0" y2="1"><stop stop-color="#2e3236"/><stop offset=".19" stop-color="#9aa0a8"/><stop offset=".32" stop-color="#e4e6e8"/><stop offset=".43" stop-color="#91979e"/><stop offset=".8" stop-color="#34393e"/><stop offset="1" stop-color="#0d1013"/></linearGradient>
<linearGradient id="glass" x2="0" y2="1"><stop stop-color="#ffffff" stop-opacity=".18"/><stop offset=".35" stop-color="#ffffff" stop-opacity=".04"/><stop offset=".85" stop-color="#ffffff" stop-opacity=".02"/><stop offset="1" stop-color="#ffffff" stop-opacity=".14"/></linearGradient>
<clipPath id="case"><rect x="-234" y="-90" width="468" height="180" rx="90"/></clipPath>
</defs>
<g id="sleeves">${range(21,i=>`<g transform="translate(${(i-10)*54},0)"><rect class="cuff" x="-25" y="-165" width="50" height="35" rx="14"/><rect class="cuff" x="-25" y="130" width="50" height="35" rx="14"/></g>`)}</g>
<g clip-path="url(#case)">
<rect x="-234" y="-90" width="468" height="180" fill="url(#steel)"/>
<rect x="-219" y="-78" width="438" height="156" rx="77" fill="#101216" stroke="#32373e" stroke-width="3"/>
<g fill="url(#barrel)" stroke="#a3a9b2"><path d="M-169 -76a80 80 0 0 0 0 152Z"/><rect x="-169" y="-73" width="15" height="146" rx="4"/>
<rect x="72" y="-70" width="16" height="140" rx="3"/><rect x="88" y="-51" width="58" height="102" rx="4"/><rect x="147" y="-74" width="21" height="148" rx="3"/>
<path d="M169 -76a80 80 0 0 1 0 152Z"/></g>
${ribs}
<rect x="-154" y="-7" width="226" height="14" fill="url(#steel)"/>
<g id="coil" fill="none" stroke="url(#steel)" stroke-width="5" stroke-linecap="round">${range(9,i=>`<path d="M${i*12} 35q-8 -70 1 -70l10 70q9 0 1 -70" />`)}</g>
<g id="shuttle"><rect x="-45" y="-59" width="90" height="118" rx="6" fill="url(#steel)" stroke="#f4f7fa"/>
${range(2,i=>`<rect x="${-39+66*i}" y="-59" width="12" height="118" rx="2" fill="url(#barrel)" stroke="#25282b"/>`)}
<path d="M0 -59v118" stroke="#fff" opacity=".65"/><path d="M-6 0h12M0 -6v12" stroke="#fff" stroke-width="2"/></g>
<path id="stopLight" d="M72 -65V65" stroke-width="4" stroke="#aeb3b9"/>
<rect x="-234" y="-90" width="468" height="180" fill="url(#glass)"/>
<path d="M-232 0h464" stroke="#c6d2df" stroke-dasharray="14 6 2 6" opacity=".55"/>
</g>
<rect x="-234" y="-90" width="468" height="180" rx="90" fill="none" stroke="#dcdee2" stroke-width="1.6"/>
<g id="leaders" stroke="#afb5bf" stroke-width="1.2" fill="none"><path d="M-110 35l-158 80h-106M72 -52l182 -65h128M0 54l258 62h120M-187 -77l-80 -40h-110"/></g>
<g fill="#dddfe4" font-size="15" font-family="Geist,monospace" letter-spacing="1"><text x="-376" y="-128">01  SHELL</text><text x="-376" y="139">02  SPRING</text><text x="378" y="139" text-anchor="end">03  MASS</text><text x="380" y="-128" text-anchor="end">04  STOP</text></g>
<g transform="translate(-225 185)" stroke="#9b9fa5">${range(51,i=>`<path d="M${i*9} 0v-${i%10===0?12:i%2===0?6:3}"/>`)}</g>
<path id="strokeNeedle" stroke="#fff" stroke-width="3" d="M0 166v23"/>
</svg>`
