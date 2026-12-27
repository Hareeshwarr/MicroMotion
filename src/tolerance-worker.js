import {study} from './tolerance-core.js'
self.onmessage=({data})=>self.postMessage(study(data))
