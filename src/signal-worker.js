import {analyse} from './signal-core.js'
self.onmessage=({data})=>{
 try{self.postMessage({analysis:analyse(data.config,data.points)})}
 catch(e){self.postMessage({error:e.message})}
}
