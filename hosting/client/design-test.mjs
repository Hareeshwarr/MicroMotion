import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
export async function verifyDesigns(page,host){
 const $=s=>page.locator(s)
 async function save(name){
  await $('#rxSave').click()
  await $('#rxName').fill(name)
  await $('#rxSaveForm button[type=submit]').click()
  await $('#rxStatus a').waitFor()
 }
 await $('#rxDefault').click()
 await $('#rxList button').nth(2).click()
 await save('Reference')
 await $('#rxMaterial').selectOption('Brass')
 assert.match(await $('#rxWarning').textContent(),/stop/)
 await $('#rxVariant').selectOption('1')
 await $('[data-panel=Parts]').click()
 assert.match(await $('#rxBill').textContent(),/7.2 mmBrass/)
 await $('[data-panel=Slice]').click()
 await $('#rxPlane').selectOption('1')
 await $('#rxDepth').press('ArrowRight')
 await $('#rxDrawing svg').waitFor()
 await page.waitForFunction(()=>document.querySelector('#rxDepthVal').textContent==='51%')
 let design
 for(const f of ['json','csv','svg','glb','stl']){
  await $('#rxFormat').selectOption(f)
  const download=page.waitForEvent('download')
  await $('#rxExport').click()
  const item=await download
  assert(item.suggestedFilename().endsWith('.'+f))
  const bytes=await readFile(await item.path())
  assert(bytes.length>100)
  if(f==='json')design=bytes
  if(f==='csv')assert.match(bytes.toString(),/Brass/)
  if(f==='svg')assert.match(bytes.toString(),/<svg/)
  if(f==='glb')assert.equal(bytes.toString('ascii',0,4),'glTF')
  if(f==='stl')assert.match(bytes.toString('ascii',0,50),/concept mesh/)
 }
 await save('New shuttle')
 await $('#rxStatus a').click()
 await $('#rxShelf select').first().waitFor()
 await $('#rxShelf>div').first().getByRole('link',{name:'Compare'}).click()
 await $('#rxCompare').waitFor()
 assert.equal(await $('#rxMaterial').inputValue(),'Brass')
 assert.match(await $('#rxDelta').textContent(),/Impact shuttle/)
 await $('#rxRestore').click()
 assert.equal(await $('#rxMaterial').inputValue(),'Tungsten')
 await page.goto(host+'/robots/designs')
 const file=buffer=>$('#rxFile').setInputFiles({name:'test.json',mimeType:'application/json',buffer})
 await file(Buffer.from('{}'))
 await page.getByText('Invalid design.',{exact:false}).waitFor()
 await file(design)
 await page.getByText('Imported test.').waitFor()
 assert.equal(await $('#rxShelf>div').count(),3)
 for(const width of [1440,1024,768,390,320]){
  await page.setViewportSize({width,height:800})
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth))
 }

 await page.getByRole('button',{name:'Delete test'}).click()
 await page.getByRole('button',{name:'Confirm delete'}).click()
 assert.equal(await $('#rxShelf>div').count(),2)
 await $('#rxExamples a').nth(1).click()
 await $('#rxCompare').waitFor()
 assert.equal(await $('#rxRobot').inputValue(),'gripper')
 assert.equal(await $('#rxPlot polyline').count(),2)
 assert.equal(await $('#rxMaterial').inputValue(),'Titanium')
 console.log('Studio swaps, five export formats, comparison, import and removal passed.')
}
