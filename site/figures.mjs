// Small monochrome technical illustrations, independent of the simulation engines.
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
const path=(d,o=1,w=1)=>`<path d="${d}" opacity="${o}" stroke-width="${w}"/>`
const pts=(n,fn)=>'M'+Array.from({length:n},(_,i)=>fn(i).map(x=>+x.toFixed(1)).join(',')).join(' ')
const wave=(x,t)=>Math.sin(x*.14+t*.065)*Math.exp(-(((x-143)/64)**2))*33
export function figure(id){
 let content=''
 if(id==='design')content='<g transform="translate(140 71) rotate(-21)">'+
 repeat(3,i=>{const x=i*65-71,r=i===1?29:36;return `<g transform="translate(${x} 0)">`+
 repeat(6,k=>`<ellipse rx="${r*.43}" ry="${r}" cx="${k*4}" opacity="${k===5?1:.38}"/>`)+
 repeat(12,k=>{const a=k*Math.PI/6;return path(`M${Math.cos(a)*r*.43} ${Math.sin(a)*r}h20`,.5)})+
 `<ellipse rx="8" ry="19" cx="20"/></g>`})+'<path d="M-122 0H122" stroke-dasharray="5 5" opacity=".6"/></g>'
 if(id==='simulation')content=repeat(36,i=>path(pts(73,j=>{let x=j*4-4,y=(i-17.5)*3.4;return [x,70+y+Math.sign(y)*Math.exp(-(((x-133)/55)**2))*32*Math.exp(-Math.abs(y)/32)+5*Math.sin(.029*x+i*.13)]}),.8-Math.abs(i-18)*.032))+
 '<g transform="translate(133 68) rotate(35)">'+repeat(9,k=>`<ellipse rx="${Math.sqrt(1-(k/9)**2)*23}" ry="23" opacity=".65"/>`)+'</g>'
 if(id==='testing')content=repeat(7,i=>path(pts(241,j=>[20+j,68+wave(20+j,5*i)*1.35+i*1.5]),i===2?1:.22,i===2?1.7:1))+'<path d="M106 14V126M174 14V126" stroke-dasharray="3 4" opacity=".63"/><circle cx="106" cy="98" r="3" fill="currentColor"/>'
 if(id==='analysis')content=repeat(18,i=>path(pts(36,j=>[10+5.65*j+3.8*i,100+1.4*i-j*.9-65*Math.exp(-(((j-19+(i-9)*.48)/6)**2)-((i-9)/10)**2)]),.26+i*.039))+
 repeat(36,j=>path(pts(18,i=>[10+5.65*j+3.8*i,100+1.4*i-j*.9-65*Math.exp(-(((j-19+(i-9)*.48)/6)**2)-((i-9)/10)**2)]),.38))
 return `<svg class="figure" viewBox="0 0 280 140" stroke="currentColor" fill="none" aria-hidden="true">${content}</svg>`
}
