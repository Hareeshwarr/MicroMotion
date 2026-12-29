import assert from 'node:assert/strict'
import {analyse,estimate,config} from './src/effects-core.js'
import {encode} from './src/tolerance-core.js'
import {robots} from './src/library.js'
import {protocols,stepAt} from './src/investigations.js'
import catalog from './src/research-catalog.json' with {type:'json'}
import docs,{searchIndex} from './site/pages.mjs'
const known=new Set(searchIndex.map(r=>r[0].split('?')[0]))
const valid=p=>{const path=p.split(/[?#]/)[0];assert(known.has(path)||Object.hasOwn(docs,path),p)}
for(const p of protocols){
 assert.equal(stepAt(p),0);assert.equal(stepAt(p,{0:{done:true}}),1)
 p[4].forEach(([path])=>valid(path))
}
assert.equal(new Set(catalog.map(c=>c.url)).size,catalog.length)
for(const r of catalog){valid(r.tool);assert(['github.com','doi.org'].includes(new URL(r.url).host))}
for(const [path,h] of Object.entries(docs)){
 const ids=[...h.matchAll(/ id="([^"]+)"/g)].map(r=>r[1])
 assert.equal(ids.length,new Set(ids).size,path)
}
for(const {id} of robots)for(const output of [0,1]){
 const s=config(new URLSearchParams({robot:id,output,n:1024})),a=analyse(s)
 assert.deepEqual(config(new URLSearchParams(encode(s))),s)
 assert.deepEqual(a,analyse(s))
 assert(a.ranks.every(r=>Number.isFinite(r.first)&&Number.isFinite(r.total)&&r.total>=0))
 assert.equal(analyse({...s,tolerances:s.v.map(()=>0)}).ranks.length,0)
}
// Balanced independent binary pairs give exact analytical indices.
for(const [fn,first,total] of [[([x,y])=>x+2*y,[.2,.8],[.2,.8]], [([x,y])=>x*y,[0,0],[1,1]]]){
 let n=0
 const a=estimate(()=>{const v=n>>1,i=(n++%2)*2;return [v>>i&1?1:-1,v>>(i+1)&1?1:-1]},fn,2,128)
 for(const r of a.ranks){
 assert(Math.abs(r.first-first[r.i])<1e-12)
 assert(Math.abs(r.total-total[r.i])<1e-12)
 }
}
console.log('Passed sensitivity, constant inputs, analytical interactions, 24 model responses, repeatability, protocol and catalogue links.')
import {archive} from './src/mcap-export.js'
import {McapIndexedReader,TempBuffer} from '@mcap/core'
import {run} from './src/exeter-core.js'
import {initial,factorial} from './src/atlas-lab-core.js'
import tracks from './instruments/motion.json' with {type:'json'}
for(const channels of [
 factorial(initial).map((p,i)=>({topic:'case'+i,fields:['time_s','shell_mm','stroke_mm','velocity_mm_s','stop_mN','wall_mN'],rows:run(p).rows})),
 [{topic:'xy',fields:['time_s','x_um','y_um'],rows:tracks[0].samples}]]){
 const bytes=await archive(channels,{source:'test'})
 const reader=await McapIndexedReader.Initialize({readable:new TempBuffer(bytes)})
 let count=0,last=-1n
 for await(const msg of reader.readMessages()){
 const channel=channels.find(x=>'/micromotion/'+x.topic===reader.channelsById.get(msg.channelId).topic)
 const row=channel.rows[msg.sequence]
 assert.deepEqual(Object.values(JSON.parse(new TextDecoder().decode(msg.data))),row.map(v=>v||0))
 assert(msg.logTime>=last)
 assert.equal(msg.logTime,BigInt(Math.round((row[0]-channel.rows[0][0])*1e9)))
 count++;last=msg.logTime
 }
 assert.equal(count,channels.reduce((s,c)=>s+c.rows.length,0))
 console.log('MCAP verified',count)
}
