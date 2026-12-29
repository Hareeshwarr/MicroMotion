import {plans,wallRecord,planKey,wallKey} from './study-store.js'
const resume=document.querySelector('.hm-choices a[href="/my-lab"]')
function refreshStudy(){
 const hasStudy=plans().length>0||!!wallRecord()
 resume.href=hasStudy?'/study':'/my-lab'
 resume.querySelector('strong').textContent=hasStudy?'Resume study':'Continue research'
 resume.querySelector('span').textContent=hasStudy?'Review notes and export results':'Open saved trials and projects'
}
refreshStudy()
window.addEventListener('pageshow',e=>{if(e.persisted)refreshStudy()})
window.addEventListener('storage',e=>{if(!e.key||[planKey,wallKey].includes(e.key))refreshStudy()})
const studies=Array.from(document.querySelectorAll('.hm-study'))
let current=0
function change(by){
 studies[current].hidden=true
 current=(current+by+studies.length)%studies.length
 studies[current].hidden=false
 document.getElementById('studyPosition').textContent=[current+1,studies.length].map(v=>String(v).padStart(2,'0')).join(' / ')
}
document.getElementById('previousStudy').onclick=()=>change(-1)
document.getElementById('nextStudy').onclick=()=>change(1)
document.querySelector('.hm-nav').onkeydown=e=>{
 if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();change(e.key==='ArrowLeft'?-1:1)}
}
