import {mkdirSync,copyFileSync} from 'node:fs'
const out='dist/cloud-run'
mkdirSync(out,{recursive:true})
for(const file of ['server.mjs','Dockerfile'])copyFileSync('hosting/'+file,out+'/'+file)
copyFileSync('dist/preview/api/[name].js',out+'/gateway.js')
copyFileSync('dist/preview/package.json',out+'/package.json')
