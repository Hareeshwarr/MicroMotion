try {
 const theme=new URLSearchParams(location.search).get('theme')||localStorage.getItem('lab-theme')
 document.documentElement.dataset.theme=theme==='dark'?'dark':'light'
} catch {}
try{if(localStorage.getItem('mm:rail')==='narrow')document.documentElement.dataset.rail='narrow'}catch{}
