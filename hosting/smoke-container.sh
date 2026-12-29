#!/usr/bin/env bash
set -euo pipefail
docker build -t micromotion-api:v68 dist/cloud-run
docker run --rm --network none --read-only -i micromotion-api:v68 node --input-type=module <<'JS'
import assert from 'node:assert/strict'
await import('./server.mjs')
const hit=(p,init)=>fetch('http://127.0.0.1:8080/api/'+p,init)
try{
 const health=await hit('health')
 assert.equal(health.status,200)
 assert.equal((await health.json()).mode,'local-first')
 const response=await hit('solve',{method:'POST',headers:{'X-Motion':'1','Content-Type':'application/json'},body:JSON.stringify({frequency:18,field:6,viscosity:2.5,flow:12,pitch:13,radius:3,turns:4})})
 assert.equal(response.status,200)
 assert.equal((await response.json()).metrics.speed.toFixed(2),'32.85')
 assert.equal((await hit('records')).status,401)
 console.log('Container passed internal health, model solution and account boundary checks.')
 process.exit(0)
}catch(e){console.error(e);process.exit(1)}
JS
