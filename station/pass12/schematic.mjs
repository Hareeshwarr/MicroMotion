// Use the same scene clock and interpolated capsule positions without a WebGL context.
export function schematic(canvas,lab,at,colour){
 const g=canvas.getContext('2d')
 let ratio=1,w,h
 return {
  setPixelRatio(r){ratio=r},
  setSize(width,height){w=width;h=height;canvas.width=w*ratio;canvas.height=h*ratio},
  render(){
   if(!lab.ready||!w||!h)return
   const view=lab.view,cut=view.snapshotState().cutaway,s=at(view.play.t)
   g.setTransform(ratio,0,0,ratio,0,0);g.fillStyle='#091625';g.fillRect(0,0,w,h)
   g.fillStyle='#bbd2eb';g.font='12px system-ui';g.fillText('Side view   /   20 Hz reference',15,23)
   g.save();g.translate(w/2,h*.36);const scale=Math.min(w/100,h/60);g.scale(scale,scale)
   for(let j=-5;j<5;j++){
    g.fillStyle=j%2?'#204661':'#1c3952';g.fillRect(j*10,-12,9.85,24)
    g.fillStyle='#3d8d95';g.fillRect(j*10,-12,9.85,1.6);g.fillRect(j*10,10.4,9.85,1.6)
   }
   const cx=view.capsule.position.x
   for(let i=-48;i<48;i+=4){
    const a=colour(lab.cmap,Math.exp(-(((i-cx)/15)**2)))
    g.fillStyle='rgb('+Array.from(a).slice(0,3).map(x=>Math.round(x*255)).join(',')+')'
    for(let y of [-8,8])g.fillRect(i,y,3,.55)
   }
   g.translate(cx,0);let metal=g.createLinearGradient(0,-5.5,0,5.5)
   for(const [p,c] of [[0,'#87acc1'],[.19,'#fbfdff'],[.6,'#88a8b9'],[1,'#435766']])metal.addColorStop(p,c)
   g.fillStyle=metal;g.beginPath();g.roundRect(-13,-5.5,26,11,5.5);g.fill()
   if(cut.enabled){
    const depth=Math.max(0,Math.min(8,5-cut.offset*.5))
    g.beginPath();g.rect(-9,-4,18,depth);g.clip()
    g.fillStyle='#122033';g.fillRect(-9,-4,18,8);g.fillStyle='#ed9c57'
    for(let j=0;j<12;j++)g.fillRect(-8+j*.6,-3,.42,6)
    g.fillStyle='#42e9d0';g.fillRect(1+s.q*1000,-2.7,3,5.4);g.fillStyle='#91acc2';g.fillRect(7,-3.2,.8,6.4)
   }
   g.restore()
  },dispose(){}
 }
}
