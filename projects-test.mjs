import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {projectURL,newProject,reference,pinRecord,projectBundle,readProject,projectStore} from './src/projects.js'

const valid='/builder?robot=helix&input0=22&input1=3.6'
assert.equal(projectURL(valid),valid)
assert.equal(projectURL('/acceptance?target=32&band=3&planned=60&required=90'),'/acceptance?target=32&band=3&planned=60&required=90')
const article='https://europepmc.org/article/MED/45678'
assert.equal(projectURL(article),article)
for(const bad of [null,'javascript:alert(1)','http://europepmc.org/article/MED/45678','https://europepmc.org.evil/article/MED/1234',article+'?next=elsewhere',article+'#x',article+'/../abc','//evil.com','/%2fbuilder','/builder\\?robot=helix','/builder?robot=helix&robot=helix','/builder#fragment','/builder?notes=private','/builder?input0=%22x','/builder?robot=%3Cscript%3E','/builder?__proto__=x','/builder?constructor=evil','/api/records','/notebook','/builder?input0=1?input1=2','/builder?token=secret']){
 assert.equal(projectURL(bad),null,'Should reject '+bad)
}
const record={title:'Example trial',id:'record-1',created:'2026-01-01',kind:'snapshot',notes:'PRIVATE',payload:{module:'DesignBench',state:{settings:{robot:'helix',input0:34,stage:'builder',notes:'PRIVATE'},results:['SECRET']}}}
const trial=pinRecord(record)
assert(trial.url.includes('input0=34'))
assert.equal(trial.local,record.id)
assert(!JSON.stringify(trial).includes('PRIVATE'))
assert.equal(pinRecord({title:'Paper',kind:'paper',payload:{url:article}}).url,article)
const library=JSON.parse(readFileSync('instruments/feed.json'))
const papers=Object.values(library.data).flat().map(reference)
assert(papers.length>0&&papers.every(Boolean))
assert.equal(reference({title:'Unsafe',source:'MED',id:'a/b'}),null)
for(let i=0;i<=3;i++){
 const p=newProject(' Shared project ',i)
 p.notes='Annotations · µm/s'
 p.items.push({...trial},{...papers[0]})
 const text=projectBundle(p),copy=readProject(text)
 assert.equal(copy.name,'Shared project')
 assert.equal(copy.notes,p.notes)
 for(const bad of ['record-1','PRIVATE','SECRET'])assert(!text.includes(bad))
 assert.equal(copy.items.length,p.items.length)
 assert.equal(projectBundle(copy),text)
 p.items[0].url='javascript:alert(1)'
 assert.throws(()=>projectBundle(p))
}
for(const bad of ['{}','[','null','{} '.repeat(500001)])assert.throws(()=>readProject(bad))
const candidate=JSON.parse(projectBundle(newProject('X',1)))
candidate.project.items[0].local='fake-vault-id'
assert(!readProject(JSON.stringify(candidate)).items[0].local)
candidate.project.items[0].url='https://example.org'
assert.throws(()=>readProject(JSON.stringify(candidate)))
const db=new Map()
const s=projectStore({get length(){return db.size},key:i=>Array.from(db.keys())[i],getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)})
const p={...newProject('My project'),id:'my-local-work',items:[trial]}
const a=s.write(p)
assert.equal(s.list().length,1)
assert.equal(s.read(a.id).items[0].local,record.id)
const b=s.write({...a,name:'New title'})
assert.equal(s.read(a.id).name,'New title')
assert.throws(()=>s.write(a))
assert.throws(()=>s.remove(a))
s.remove(b)
assert.equal(s.list().length,0)
assert.throws(()=>s.write(b))
console.log('Research projects · import isolation, public settings, '+papers.length+' bundled papers, stale edits, cross-tab deletion and local storage passed.')
