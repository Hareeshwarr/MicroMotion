import {$,el} from './world-ui.js'
export function button(text,click){
 const b=el('button',text,'outline');b.type='button';b.onclick=click;return b
}
export const num=n=>n==null?'—':String(+n.toPrecision(5))
export function meters(id,arr){
 $(id).replaceChildren(...arr.map(([label,value])=>{const d=el('div');d.append(el('small',label),el('strong',value));return d}))
}
export function scope(id,series,xLabel,alt,range){
 const box=$(id),width=Math.max(300,box.clientWidth||700),height=232
 const all=series.flatMap(s=>s.points),xx=all.map(v=>v[0]),yy=all.map(v=>v[1])
 const [xmin,xmax]=range||[Math.min(...xx),Math.max(...xx)]
 const lo=Math.min(...yy),hi=Math.max(...yy),span=hi-lo||1
 const x=n=>53+(width-72)*(n-xmin)/(xmax-xmin||1),y=n=>17+165*(hi-n)/span
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg')
 svg.setAttribute('viewBox','0 0 '+width+' '+height);svg.setAttribute('role','img');svg.setAttribute('aria-label',alt)
 function add(tag,attrs,t){
  const node=document.createElementNS(ns,tag)
  for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v)
  if(t!=null)node.textContent=t
  svg.append(node)
 }
 const compact=v=>String(+v.toPrecision(3)).length>6?v.toExponential(0):String(+v.toPrecision(3))
 for(let i=0;i<=4;i++){
  const v=lo+span*i/4
  add('line',{x1:52,x2:width-18,y1:y(v),y2:y(v),stroke:'var(--line)'})
  add('text',{x:46,y:y(v)+4,fill:'var(--secondary)','text-anchor':'end'},compact(v))
 }
 const ticks=width<410?3:5
 for(let i=0;i<=ticks;i++){
  const v=xmin+(xmax-xmin)*i/ticks
  add('text',{x:x(v),y:201,fill:'var(--secondary)','text-anchor':i===ticks?'end':'middle'},compact(v))
 }
 add('text',{x:width/2+20,y:225,fill:'var(--secondary)','text-anchor':'middle'},xLabel)
 for(const {points,color='var(--ink)',dash,dots} of series){
  if(dots)for(const [a,b]of points)add('circle',{cx:x(a),cy:y(b),r:3.7,fill:color,stroke:'var(--bg)'})
  else add('polyline',{points:points.map(([a,b])=>x(a)+','+y(b)).join(' '),stroke:color,'stroke-width':1.6,fill:'none','stroke-dasharray':dash||'none'})
 }
 box.replaceChildren(svg)
}
export function lines(id,items){
 $(id).replaceChildren(...items.map(([k,v])=>{
  const row=el('div',null,'aq-line');row.append(el('span',k),el('span',v));return row
 }))
}
