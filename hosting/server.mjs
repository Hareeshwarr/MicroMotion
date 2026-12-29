import {createServer} from 'node:http'
import handler from './gateway.js'
const server=createServer({requestTimeout:20_000,headersTimeout:10_000},handler)
server.listen(Number(process.env.PORT||8080),'0.0.0.0')
process.on('SIGTERM',()=>server.close())
