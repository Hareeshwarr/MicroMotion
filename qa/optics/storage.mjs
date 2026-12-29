import 'fake-indexeddb/auto'
import {openVault,CONFIG_SCHEMA} from '../../public/vault.js'
import {vaultRecords} from '../../src/trials.js'
import {guestDB} from '../../src/guest.js'
import assert from 'node:assert/strict'

const v=await openVault({now:()=>new Date('2026-01-01T00:00:00Z')})
const config={schema:CONFIG_SCHEMA,module:'Tracker',parameters:{}}
const parent=await v.saveTrial({config,title:'Parent'})
const series=[{channel:'x',data:new Float64Array([1,2,3])}]
const state={settings:{seed:42},summary:{travel:12}}
const {trialId,bundle}=await v.saveTrial({config,title:'Derived',parentTrialId:parent.trialId,series,state})
await vaultRecords('records/'+trialId,{title:'Recheck',notes:'Drift at t = 3'},'PATCH')
const after=await v.getTrial(trialId,{includeSeries:true})
for(const k of ['createdAt','lineage','configHash','state','provenance','channels','build'])assert.deepEqual(after[k],bundle[k])
assert.equal(after.title,'Recheck')
assert.deepEqual(after.series[0].data,series[0].data)
assert.deepEqual(after.integrity.seriesHashes,bundle.integrity.seriesHashes)
assert((await v.verifyIntegrity(trialId)).ok)
await assert.rejects(v.editTrial(bundle,{title:'Stale',notes:''}),/changed/)
await assert.rejects(v.editTrial(after,{title:' ',notes:''}),/title/)
await v.deleteTrial(trialId)
await assert.rejects(v.editTrial(after,{title:'Deleted',notes:''}),/removed/)
assert.equal(await v.getTrial(trialId),null)
const ids=await Promise.all(Array.from({length:100},(_,i)=>guestDB('records',{kind:'note',title:'check '+i,notes:'',payload:{}},'POST')))
assert.equal(new Set(ids.map(r=>r.id)).size,100)
assert.equal((await guestDB('records')).length,101)
await Promise.all(ids.map(({id})=>guestDB('records/'+id,{},'DELETE')))
assert.equal((await guestDB('records')).length,1)
v.close()
console.log('100 simultaneous synthetic notes, metadata-only edits, stale write rejection and deletion passed')
