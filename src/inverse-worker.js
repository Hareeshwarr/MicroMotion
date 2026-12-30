import {search} from './inverse-core.js'
self.onmessage=event=>{
 try{self.postMessage({result:search(event.data)})}
 catch(e){self.postMessage({error:e.message})}
}
