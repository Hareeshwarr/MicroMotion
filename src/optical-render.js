export function drawAnchors(ctx,points){
 ctx.save();ctx.font='bold 15px monospace';ctx.lineWidth=1.5
 points.forEach((p,j)=>{
  if(!p)return
  const [x,y]=p
  ctx.strokeStyle=ctx.fillStyle=j===2?'#91d7ff':'white'
  ctx.strokeRect(x-11,y-11,22,22);ctx.fillText('ABC'[j],x-5,y-17)
 })
 ctx.restore()
}
export function drawBench(ctx,clip,i){
 const t=i/119,incident=clip.scenario==='pause',u=incident?(i<=51?i:Math.max(51,i-20))/99:t
 const x=153+490*u+11*Math.sin(10*Math.PI*u),y=182+5*Math.sin(6*Math.PI*u)
 ctx.fillStyle='#080a0d';ctx.fillRect(0,0,800,404)
 ctx.save()
 if(clip.motion){
  ctx.translate(400+22*Math.sin(12*t)+17*t,202+8*Math.sin(23*t))
  ctx.rotate(.044*Math.sin(17*t));ctx.scale(1+.035*t,1+.035*t);ctx.translate(-400,-202)
 }
 ctx.lineWidth=1;ctx.strokeStyle='#24282d'
 for(let k=0;k<=800;k+=32){ctx.beginPath();ctx.moveTo(k,0);ctx.lineTo(k,404);ctx.stroke()}
 for(let j=0;j<404;j+=32){ctx.beginPath();ctx.moveTo(0,j);ctx.lineTo(800,j);ctx.stroke()}
 ctx.font='14px monospace';ctx.fillStyle='#aab4bc';ctx.fillText('AXIAL VIEW   /   SIMULATED',26,33)
 ctx.fillText(String(i+1).padStart(3,'0')+' / 120',680,33)
 for(let a=0;a<79;a++){ctx.fillStyle='#899199';ctx.fillRect(10+a*10,52,1,a%5?7:15)}
 function box(x,y,w,h,r,colour){ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=colour;ctx.fill()}
 for(const y0 of [89,255]){
  box(26,y0,748,21,6,'#353b41');box(27,y0+1,746,1,0,'#a6b0bc')
  box(32,y0+7,736,5,2,'#101418')
  for(const a of [42,750])box(a,y0+6,9,9,5,'#77818b')
 }
 if(clip.motion)for(const [x,y] of [[110,100],[incident&&i>=90&&i<=96?702:690,100],[400,266]])box(x-6,y-6,12,12,6,'#fafafa')
 const g=ctx.createLinearGradient(0,y-44,0,y+44)
 for(const [k,c] of [[0,'#737c84'],[.18,'#e3e5e5'],[.5,'#91979c'],[.8,'#343a41'],[1,'#707981']])g.addColorStop(k,c)
 box(x-102,y-44,204,88,44,g);box(x-45,y-43,90,86,9,'#1e252c')
 for(const a of [-54,51])box(x+a,y-43,3,86,1,'#1c2026')
 box(x-31,y-29,62,58,20,'#0b0d10')
 if(i!==44&&i!==45)box(x-10,y-10,20,20,10,'#80d4ff')
 box(80,312,640,52,8,'#e5e5e3')
 for(let a=120;a<=680;a+=80)box(a-7,331,14,14,7,'#131619')
 ctx.fillStyle='#aab4bc';ctx.fillText('REFERENCE   /   5 mm pitch',80,389);ctx.restore()
}
