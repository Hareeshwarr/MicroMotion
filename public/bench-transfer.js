// Defer until the normal file handler is ready. Reloading the destination must not replay a prior recording.
function receive(){
 const url=new URL(location.href)
 if(url.searchParams.get('source')!=='tracker'||url.hash!=='#bench')return
 url.searchParams.delete('source')
 history.replaceState(history.state,'',url)
 const input=document.getElementById('file')
 try{
  const key='mm:tracker-review'
  const raw=sessionStorage.getItem(key)
  sessionStorage.removeItem(key)
  const {at,csv}=JSON.parse(raw)
  if(!Number.isFinite(at)||Math.abs(Date.now()-at)>120000||typeof csv!=='string'||csv.length>5000000)throw Error()
  const files=new DataTransfer()
  files.items.add(new File([csv],'tracking-audit.csv',{type:'text/csv'}))
  input.files=files.files
  input.dispatchEvent(new Event('change',{bubbles:true}))
 }catch{
  const note=document.createElement('p')
  note.setAttribute('role','status')
  note.textContent='Transfer unavailable. Export Audit CSV from Video tracker and select it here.'
  input.parentElement.after(note)
 }
}
document.addEventListener('DOMContentLoaded',receive,{once:true})
