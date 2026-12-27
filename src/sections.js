import {Vector3,Box3} from 'three'
// Intersect the displayed triangles (including isolated / exploded parts) with
// an orthogonal plane. Output coordinates remain in the assembly display unit.
export function section(root,axis,percent){
 root.updateWorldMatrix(true,true)
 const box=new Box3()
 root.traverseVisible(m=>{if(m.isMesh)box.expandByObject(m,true)})
 const [k,u,v]=[[0,1,2],[1,0,2],[2,0,1]][axis]
 const lo=box.min.toArray(),hi=box.max.toArray(),pos=lo[k]+percent/100*(hi[k]-lo[k])
 const segments=[],p=new Vector3()
 root.traverseVisible(m=>{
  if(!m.isMesh)return
  const g=m.geometry,a=g.attributes.position,vs=[]
  for(let i=0;i<a.count;i++)vs.push(p.fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld).toArray())
  const index=g.index?.array,len=index?.length??a.count
  for(let i=0;i<len;i+=3){
   const pair=[]
   for(let j=0;j<3;j++){
    const c=i+j,d=i+(j+1)%3,A=vs[index?index[c]:c],B=vs[index?index[d]:d]
    if((A[k]<=pos)===(B[k]<=pos))continue
    const f=(pos-A[k])/(B[k]-A[k])
    pair.push([A[u]+(B[u]-A[u])*f,A[v]+(B[v]-A[v])*f])
   }
   if(pair.length===2&&Math.hypot(pair[1][0]-pair[0][0],pair[1][1]-pair[0][1])>1e-11)segments.push(pair)
  }
 })
 return {pos,segments,width:hi[u]-lo[u],height:hi[v]-lo[v],center:[(lo[u]+hi[u])/2,(lo[v]+hi[v])/2]}
}
export function vectorSlice(a,unit,axis,ink='#17181b'){
 const {width,height,center:[x,y],segments}=a
 const scale=Math.min(620/width,302/height),bar=10**Math.floor(Math.log10(130/scale)),size=[5,2,1].map(v=>bar*v).find(v=>v*scale<=130)
 const point=([u,v])=>(340+(u-x)*scale).toFixed(3)+' '+(175-(v-y)*scale).toFixed(3)
 const path=segments.map(([A,B])=>'M'+point(A)+'L'+point(B)).join('')
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 400" role="img" aria-label="Mesh cross-section" color="${ink}">
 <path d="M340 10V340M15 175H665" stroke="currentColor" stroke-dasharray="8 5" opacity=".22"/>
 <path d="${path}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
 <path d="M30 362v6h${size*scale}v-6" fill="none" stroke="currentColor" stroke-width="2"/>
 <g font-family="monospace" font-size="17" fill="currentColor"><text x="30" y="390">${+size.toPrecision(4)} ${unit}</text>
 <text x="650" y="390" text-anchor="end">${'XYZ'[axis]} = ${+a.pos.toPrecision(4)} ${unit}</text>
 ${path?'':'<text x="340" y="154" text-anchor="middle">Plane misses the mesh</text>'}</g></svg>`
}
