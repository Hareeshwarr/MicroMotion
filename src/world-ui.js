export const $=id=>document.getElementById(id)
export function el(tag,text,cls){
 const e=document.createElement(tag)
 if(text!=null)e.textContent=text
 if(cls)e.className=cls
 return e
}
export function link(text,href){const a=el('a',text);a.href=href;return a}
export function download(name,content,mime='application/json'){
 const a=link('',URL.createObjectURL(new Blob([content],{type:mime})))
 a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
export async function lookup(params){
 const res=await fetch('/api/world?'+new URLSearchParams(params),{signal:AbortSignal.timeout(21000)})
 if(!res.ok)throw Error('Index unavailable')
 return res.json()
}
