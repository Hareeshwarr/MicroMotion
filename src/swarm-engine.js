// Axial pressure-driven Hele-Shaw approximation in a 2D chamber.
// Lengths are µm, time s. The robots are point agents with one-way fluid coupling.
export const W=600,H=270,dt=.05
const dx=5,cols=W/dx+1,rows=H/dx+1,N=cols*rows
const clamp=(x,a,b)=>x<a?a:x>b?b:x
const index=(x,y)=>clamp(Math.round(x/dx),0,cols-1)+cols*clamp(Math.round(y/dx),0,rows-1)
const grid=()=>new Float32Array(N)
const root2=Math.SQRT2
function pressure(mask,flow){
 // Dirichlet pressure on the vertical ends. Omit faces touching solids
 // or the top/bottom boundaries (insulating, zero normal flux).
 const p=new Float64Array(N),u=grid(),v=grid(),degree=new Float64Array(N)
 for(let i=0;i<N;i++){
  const x=i%cols
  p[i]=cols-1-x
  if(x&&x<cols-1&&mask[i]){
   const count=mask[i-1]+mask[i+1]+(mask[i-cols]||0)+(mask[i+cols]||0)
   if(count)degree[i]=1/count
  }
 }
 let residual=0,iterations=0
 if(flow!==0){
  do{
   residual=0
   for(let i=1;i<N-1;i++)if(degree[i]){
    let sum=0
    if(mask[i-1])sum+=p[i-1]
    if(mask[i+1])sum+=p[i+1]
    if(mask[i-cols])sum+=p[i-cols]
    if(mask[i+cols])sum+=p[i+cols]
    const d=sum*degree[i]-p[i]
    p[i]+=1.93*d
    if(Math.abs(d)>residual)residual=Math.abs(d)
   }
   iterations++
  }while(iterations<2000&&residual>1e-5)
 }
 for(let i=0;i<N;i++)if(mask[i]){
  const x=i%cols
  const w=x&&mask[i-1]?p[i-1]:p[i],e=x<cols-1&&mask[i+1]?p[i+1]:p[i]
  u[i]=flow*(w-e)*(x===0||x===cols-1?1:.5)
  v[i]=i<cols||i>=N-cols?0:flow*((mask[i-cols]?p[i-cols]:p[i])-(mask[i+cols]?p[i+cols]:p[i]))*.5
 }
 return {u,v,iterations,residual,converged:residual<=1e-5}
}

function route(mask,clear,field,cfg){
 // Reverse Dijkstra on free grid cells. A corner rule prevents diagonal
 // shortcuts across solid faces. Use an indexed min-heap for decrease-key.
 const dist=grid().fill(Infinity),next=new Int32Array(N).fill(-1)
 const heap=new Int32Array(N+1),pos=new Int32Array(N)
 let size=0
 function push(i){
  let k=pos[i]||++size
  while(k>1&&dist[heap[k>>1]]>dist[i]){
   heap[k]=heap[k>>1];pos[heap[k]]=k;k>>=1
  }
  heap[k]=i;pos[i]=k
 }
 function pop(){
  const first=heap[1],end=heap[size--]
  let k=1
  while(k*2<=size){
   let j=k*2
   if(j<size&&dist[heap[j+1]]<dist[heap[j]])j++
   if(dist[end]<=dist[heap[j]])break
   heap[k]=heap[j];pos[heap[k]]=k;k=j
  }
  heap[k]=end;pos[end]=k;pos[first]=-1
  return first
 }
 const [tx,ty,r]=cfg.target
 const forward=cfg.speed
 for(let i=0;i<N;i++)if(mask[i]&&Math.hypot((i%cols)*dx-tx,Math.floor(i/cols)*dx-ty)<=r){
  dist[i]=0;push(i)
 }
 const ux=field.u,vy=field.v
 const weight=grid()
 for(let i=0;i<N;i++)weight[i]=1+6*Math.exp(-Math.max(0,clear[i])/6)
 while(size){
  const i=pop(),x=i%cols
  for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++){
   const j=i+a+b*cols
   if(x+a<0||x+a>=cols||!mask[j]||pos[j]===-1)continue
   if(a&&b&&(!mask[i+a]||!mask[i+b*cols]))continue
   const span=a&&b?root2:1
   const u=(ux[i]+ux[j])*.5,v=(vy[i]+vy[j])*.5
   // Estimate transit from j to i, compensating for cross-current.
   // Give locally infeasible headings a high finite penalty, since
   // this guide is a heuristic and the lattice discretises headings.
   const along=-(a*u+b*v)/span,cross=(b*u-a*v)/span
   const rem=forward**2-cross**2
   const speed=along+Math.sqrt(Math.max(0,rem))
   const cost=dist[i]+dx*span*.5*(weight[i]+weight[j])*(rem<0?6:1)/Math.max(.2,speed)
   if(Math.fround(cost)<dist[j]){
    dist[j]=cost;next[j]=i;push(j)
   }
  }
 }
 let reachable=false
 for(let i=0;i<N;i++)if(i%cols<=13&&Number.isFinite(dist[i])){reachable=true;break}
 return {dist,next,reachable}
}

// Cache a single unit-pressure solve. A fixed mask is linear in pressure drop.
// Return fresh velocity arrays so transferable frames cannot detach the cache.
let pressureKey,unit
export function environment(cfg){
 const clear=grid(),mask=new Uint8Array(N)
 for(let i=0;i<N;i++){
  const x=i%cols*dx,y=Math.floor(i/cols)*dx
  let d=Math.min(y,H-y)
  let free=true
  for(const [a,b,r] of cfg.obs){
   const gap=Math.hypot(x-a,y-b)-r
   d=Math.min(d,gap)
   if(gap<=0)free=false
  }
  clear[i]=d;mask[i]=+free
 }
 const key=JSON.stringify(cfg.obs)
 let field
 if(cfg.flow===0)field=pressure(mask,0)
 else{
  if(key!==pressureKey){unit=pressure(mask,1);pressureKey=key}
  field={...unit,u:unit.u.map(a=>a*cfg.flow),v:unit.v.map(a=>a*cfg.flow)}
 }
 return {cols,rows,clear,mask,...field,...route(mask,clear,field,cfg)}
}

function sample(arr,x,y){
 x/=dx;y/=dx
 const a=Math.min(cols-2,Math.floor(x)),b=Math.min(rows-2,Math.floor(y)),i=a+cols*b
 x-=a;y-=b
 return (1-y)*((1-x)*arr[i]+x*arr[i+1])+y*((1-x)*arr[i+cols]+x*arr[i+cols+1])
}

// First entry of a segment into a circle, as a fraction of segment length.
function enter(x,y,vx,vy,circle){
 const px=x-circle[0],py=y-circle[1],r=circle[2]
 const c=px*px+py*py-r*r
 if(c<0)return 0
 const b=px*vx+py*vy
 if(b>=0)return Infinity
 const a=vx*vx+vy*vy,d=b*b-a*c
 return d<0?Infinity:Math.max(0,(-b-Math.sqrt(d))/a)
}

export function swarm(cfg,env,mode){
 const {count}=cfg,guided=mode==='guided',learned=mode==='learned'
 let {obs,target,cohesion,noise,policy}=cfg
 let s=cfg.seed>>>0
 const random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)+.5)/4294967296
 const vector=()=>new Float64Array(count)
 const x=vector(),y=vector(),vx=vector(),vy=vector()
 const arrived=new Uint8Array(count),touched=new Uint8Array(count)
 let sigma=Math.sqrt(2*cfg.diffusion*dt)
 const radius=30,nx=Math.floor(W/radius)+1,ny=Math.floor(H/radius)+1
 const head=new Int32Array(nx*ny),link=new Int32Array(count)
 let hit=0,contacts=0,steps=0
 for(let i=0;i<count;i++){
  let trial=0
  do{
   x[i]=10+55*random();y[i]=H*(.18+.64*random())
   if(++trial>4096)throw Error('Inlet blocked. Move obstacles away from the start.')
  }while(obs.some(o=>Math.hypot(x[i]-o[0],y[i]-o[1])<=o[2]))
 }
 function move(i){
  let a=x[i],b=y[i],dx=vx[i],dy=vy[i]
  // Remove only the inward component of motion at contact. Re-check
  // subsequent tangential motion against other obstacles and the target.
  for(let pass=0;pass<5;pass++){
   let first=1,wall=null
   const ax=clamp(a+dx,0,W)-a,ay=clamp(b+dy,0,H)-b
   for(let k=0;k<obs.length;k++){
    const o=obs[k],t=enter(a,b,ax,ay,o)
    if(t<=first){first=t;wall=o}
   }
   const finish=enter(a,b,ax,ay,target)
   if(finish<=first){
    a+=ax*finish;b+=ay*finish
    arrived[i]=1;hit++
    break
   }
   a+=ax*first;b+=ay*first
   if(!wall)break
   if(!touched[i]){touched[i]=1;contacts++}
   const ex=(a-wall[0])/wall[2],ey=(b-wall[1])/wall[2],slip=(ay*ex-ax*ey)*(1-first)
   dx=-ey*slip;dy=ex*slip
   // Avoid repeated zero-distance contacts due to roundoff.
   a+=1e-8*ex;b+=1e-8*ey
   if(Math.abs(slip)<1e-9)break
  }
  x[i]=clamp(a,0,W);y[i]=clamp(b,0,H)
 }

 function step({power=1}={}){
  const drive=clamp(power,0,1)*cfg.speed
  head.fill(-1)
  for(let i=0;i<count;i++)if(!arrived[i]){
   const k=Math.floor(x[i]/radius)+nx*Math.floor(y[i]/radius)
   link[i]=head[k];head[k]=i
  }
  for(let i=0;i<count;i++){
   // Same three draws per agent and step in each controller, even after absorption.
   const perturb=(random()*2-1)*Math.sqrt(3)*noise,rad=random(),theta=random()*2*Math.PI
   if(arrived[i])continue
   const a=x[i],b=y[i],u=sample(env.u,a,b),v=sample(env.v,a,b)
   let gx=target[0]-a,gy=target[1]-b
   if(learned&&policy){
    const col=Math.min(policy.cols-1,Math.floor(a*policy.cols/W))
    const row=Math.min(policy.rows-1,Math.floor(b*policy.rows/H))
    const angle=policy.angles[row*policy.cols+col]
    if(Number.isFinite(angle)){gx=Math.cos(angle);gy=Math.sin(angle)}
   }else if(guided){
    let j=index(a,b)
    // A point near the true curved boundary can snap into a solid cell.
    if(!env.mask[j]){
     let cost=Infinity
     for(let l=-1;l<=1;l++)for(let k=-1;k<=1;k++){
      const h=index(a+k*dx,b+l*dx)
      if(env.dist[h]<cost){j=h;cost=env.dist[h]}
     }
    }
    for(let k=0;k<5&&env.next[j]>=0;k++)j=env.next[j]
    if(env.dist[j]>0&&Number.isFinite(env.dist[j])){
     gx=(j%cols)*dx-a;gy=Math.floor(j/cols)*dx-b
    }
   }
   const inv=1/(Math.sqrt(gx*gx+gy*gy)||1)
   gx*=inv;gy*=inv
   if(cohesion>0){
    const bx=Math.floor(a/radius),by=Math.floor(b/radius)
    let tx=0,ty=0,m=0
    for(let row=Math.max(0,by-1);row<=Math.min(ny-1,by+1);row++){
     for(let col=Math.max(0,bx-1);col<=Math.min(nx-1,bx+1);col++){
      for(let k=head[col+row*nx];k>=0;k=link[k]){
       if(k===i)continue
       const rx=x[k]-a,ry=y[k]-b,d2=rx*rx+ry*ry
       if(d2>=radius**2)continue
       // Local attraction outside 8 µm and short-range separation inside.
       const d=Math.sqrt(d2),weight=(1-8/Math.max(.25,d))*(1-d/radius)
       tx+=rx*weight;ty+=ry*weight;m+=1-d/radius
      }
     }
    }
    const gain=cohesion*.12/Math.max(1,m)
    gx+=gain*tx;gy+=gain*ty
    const norm=1/(Math.sqrt(gx*gx+gy*gy)||1)
    gx*=norm;gy*=norm
   }
   if(guided&&drive>0){
    const cross=clamp((gx*v-gy*u)/drive,-.92,.92),fwd=Math.sqrt(1-cross*cross)
    const hx=gx*fwd+gy*cross
    gy=gy*fwd-gx*cross;gx=hx
   }
   const c=Math.cos(perturb),sn=Math.sin(perturb),d=sigma*Math.sqrt(-2*Math.log(rad))
   vx[i]=dt*(u+drive*(gx*c-gy*sn))+d*Math.cos(theta)
   vy[i]=dt*(v+drive*(gx*sn+gy*c))+d*Math.sin(theta)
  }
  let sx=0,sy=0,sum=0
  for(let i=0;i<count;i++){
   if(!arrived[i])move(i)
   sx+=x[i];sy+=y[i];sum+=x[i]*x[i]+y[i]*y[i]
  }
  steps++
  const meanX=sx/count,meanY=sy/count
  return {hit,contacts,spread:Math.sqrt(Math.max(0,sum/count-meanX**2-meanY**2)),meanX,meanY,time:steps*dt}
 }
 function retarget(nextCfg,nextEnv){
  if(nextCfg.count!==count)throw Error('Restart after changing agent count.')
  cfg=nextCfg;env=nextEnv
  ;({obs,target,cohesion,noise,policy}=cfg)
  sigma=Math.sqrt(2*cfg.diffusion*dt)
  let displaced=0
  for(let i=0;i<count;i++){
   if(arrived[i])continue
   const a=x[i],b=y[i]
   const free=(x,y)=>x>=0&&y>=0&&x<=W&&y<=H&&obs.every(([cx,cy,r])=>(x-cx)**2+(y-cy)**2>=r*r)
   if(!free(a,b)){
    // The new geometry, not the trajectory, caused this displacement.
    // Record it separately. No contact is attributed to the controller.
    displaced++
    let best=Infinity
    for(const [cx,cy,r] of obs){
     const d=Math.hypot(a-cx,b-cy)
     if(d>=r)continue
     const px=cx+(r+1e-7)*(d?(a-cx)/d:1),py=cy+(r+1e-7)*(d?(b-cy)/d:0)
     if(r-d<best&&free(px,py)){x[i]=px;y[i]=py;best=r-d}
    }
    if(best===Infinity){
     for(let j=0;j<N;j++)if(env.mask[j]){
      const px=(j%cols)*dx,py=Math.floor(j/cols)*dx
      const gap=(px-a)**2+(py-b)**2
      if(gap<best){best=gap;x[i]=px;y[i]=py}
     }
     if(!Number.isFinite(best))throw Error('No unblocked grid cells remain.')
    }
   }
  }
  return displaced
 }
 return {step,x,y,arrived,touched,retarget}
}
