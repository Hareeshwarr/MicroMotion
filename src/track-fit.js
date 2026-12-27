// Small 2-D drift/diffusion diagnostic. All data are in µm and seconds.
// Every increment belongs to just one split. No parameters are fitted on the holdout.
export function checkTrack(p){
 if(!Array.isArray(p)||p.length<40||p.length>20000)throw Error('Use 40 to 20,000 position samples.')
 if(p.some(q=>q.length!==3||q.some(x=>!Number.isFinite(x)||Math.abs(x)>1e9)))throw Error('Use three finite numbers in each row.')
 const dt=(p.at(-1)[0]-p[0][0])/(p.length-1)
 if(dt<1e-6||dt>3600||p.some((r,i)=>i&&Math.abs((r[0]-p[i-1][0])/dt-1)>.01))throw Error('Timestamps must increase at a regular interval within 1%. Check for dropped frames.')
 return dt
}
export function readXY(str){
 const lines=str.trim().split(/\r?\n/)
 if(lines.shift().replace(/\s/g,'')!=='time_s,x_um,y_um')throw Error('Expected time_s,x_um,y_um.')
 const p=lines.map(z=>z.split(',').map(v=>v.trim()?Number(v):NaN))
 checkTrack(p)
 return p
}
export const allowedLags=p=>[1,2,5,10,15,25,50].filter(n=>Math.floor((p.length-1)/n)>=12)
export function fitTrack(p,lag=1){
 const dt=checkTrack(p)*lag
 if(!allowedLags(p).includes(lag))throw Error('Too few increments for this lag.')
 const increments=[]
 for(let i=lag;i<p.length;i+=lag)increments.push([p[i][1]-p[i-lag][1],p[i][2]-p[i-lag][2]])
 const n=Math.floor(increments.length*.7),train=increments.slice(0,n),test=increments.slice(n)
 const mean=(a,f)=>a.reduce((s,x)=>s+f(x),0)/a.length
 const dx=mean(train,q=>q[0]),dy=mean(train,q=>q[1])
 const err=([x,y])=>(x-dx)**2+(y-dy)**2
 const stop=([x,y])=>x*x+y*y
 const variance=train.reduce((s,z)=>s+err(z),0)/(n-1)
 const D=variance/(4*dt),speed=Math.hypot(dx,dy)/dt
 const rho=variance>1e-16?mean(train.slice(1).map(([x,y],i)=>(x-dx)*(train[i][0]-dx)+(y-dy)*(train[i][1]-dy)),z=>z)/variance:null
 const residual=Math.sqrt(mean(test,err)),baseline=Math.sqrt(mean(test,stop))
 return {lag,dt,cut:n*lag,n,m:test.length,speed,D,vx:dx/dt,vy:dy/dt,residual,baseline,rho,expected:Math.sqrt(variance),
   exceeds:speed>180||D>35,alerts:[...(residual>=baseline-1e-10?['No improvement over holding position.']:[]),
   ...(Math.abs(rho||0)>.3?['Consecutive residuals are correlated.']:[]),
   ...(residual>2*Math.sqrt(variance)+1e-9||residual<.5*Math.sqrt(variance)-1e-9?['Held-out scatter differs from training by more than a factor of two.']:[])]}
}
