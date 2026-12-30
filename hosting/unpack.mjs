import seed from '../src/scholar-seed.json' with {type:'json'}
import {refresh} from './scholar.mjs'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {dirname} from 'node:path'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
const {parts,sha256,count}=JSON.parse(readFileSync('manifest.json','utf8'))
const buffer=Buffer.concat(parts.map(p=>readFileSync(p)))
assert.equal(createHash('sha256').update(buffer).digest('hex'),sha256)
const files=JSON.parse(gunzipSync(buffer))
assert.equal(files.length,count)
for(const [name,body] of files){
 assert(/^[a-zA-Z0-9._/-]+$/.test(name)&&!name.includes('..')&&!name.startsWith('/'))
 mkdirSync(dirname('web/'+name),{recursive:true})
 writeFileSync('web/'+name,Buffer.from(body,'base64'))
}
console.log('Extracted',count,'MicroMotion files')

// Optional supplement outside the immutable offline bundle. Never ship the key.
const scholar=process.env.VERCEL_ENV==='production'
 ?await refresh(seed,process.env.SEMANTIC_SCHOLAR_API_KEY):seed
writeFileSync('web/scholar-current.json',JSON.stringify(scholar))
console.log('Semantic Scholar',scholar===seed?'bundled':'refreshed',Object.keys(scholar.papers).length,'papers')
