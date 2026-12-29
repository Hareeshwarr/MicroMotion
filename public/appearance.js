try {
 const theme=new URLSearchParams(location.search).get('theme')||localStorage.getItem('lab-theme')
 document.documentElement.dataset.theme=theme==='light'?'light':'dark'
} catch {}
try{if(localStorage.getItem('mm:rail')==='narrow')document.documentElement.dataset.rail='narrow'}catch{}
