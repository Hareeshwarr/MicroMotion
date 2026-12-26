export function validate(cfg,motion){
 let {rho,sigma,drift,frames}=cfg;
 if(!([rho,sigma,drift,frames].every(Number.isFinite)&&rho>=0&&rho<=.99&&sigma>=.1&&sigma<=10&&Math.abs(drift)<=30&&[7,13,25].includes(frames)))throw Error("Invalid study assumptions");
 // Exact endpoint variance for a stationary AR(1) error. Draw only final difference noise.
 let v=0;for(let i=0;i<3;i++)for(let j=0;j<3;j++)v+=2*sigma*sigma/9*(rho**Math.abs(i-j)-rho**(frames-3+j-i));
 let seed=2808388;
 function uniform(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return (seed+.5)/4294967296}
 const all=motion();
 const cuts=[sigma*Math.sqrt(-4*Math.log(.05)/3),Math.sqrt(-2*v*Math.log(.05))];
 const byfile=all.map(rec=>{
  const rates=cuts.map(c=>({cut:c,hits:0,false:0}));let n=0;
  for(let [x,y] of rec.delta[frames])for(let k=0;k<32;k++){
    const m=Math.sqrt(-2*v*Math.log(uniform())),t=2*Math.PI*uniform();
    const a=m*Math.cos(t)+drift*(frames-3)/25,b=m*Math.sin(t);
    for(const r of rates){if(a*a+b*b>r.cut**2)r.false++;if((a+x)**2+(b+y)**2>r.cut**2)r.hits++}n++
  }
  return {name:rec.name,n,rates:rates.map(r=>({detection:r.hits/n,alerts:r.false/n}))}
 });
 return {settings:{rho,sigma,drift,frames},byfile,rates:cuts.map((cut,i)=>({cut,detection:byfile.reduce((a,r)=>a+r.rates[i].detection,0)/all.length,alerts:byfile.reduce((a,r)=>a+r.rates[i].alerts,0)/all.length}))}
}
