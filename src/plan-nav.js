import {protocols} from './investigations.js'
export function planNav(){
 const link=document.querySelector('a[data-inquiry]')
 if(!link)return
 const label=link.querySelector('span')||link
 const reset=()=>{link.href='/investigations';label.textContent='Studies'}
 try{
 const [id,j]=JSON.parse(sessionStorage.getItem('active-inquiry')||'[]')
 const plan=protocols.find(p=>p[0]===id)
 if(!plan||!Number.isInteger(j)||!plan[4][j]||plan[4][j][0].split(/[?#]/)[0]!==location.pathname)return reset()
 link.href='/investigations/'+id;label.textContent='← Step '+(j+1)+'/'+plan[4].length
 link.title='Back to '+plan[1]
 }catch{reset()}
}
planNav()
