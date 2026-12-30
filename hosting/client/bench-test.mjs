import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'

// Use the actual practice recording, file download and importer, without device access.
export async function verifyBench(page,host){
 await page.goto(host+'/workspace')
 await page.locator('.hm-choices a[href="/tools/Tracker"]').click()
 const tracker=page.frameLocator('iframe:visible')
 await tracker.locator('#run').click()
 await tracker.locator('#stats').getByText('80.00 mm',{exact:true}).waitFor()
 const pending=page.waitForEvent('download')
 await tracker.locator('#audit').click()
 const csv=await readFile(await (await pending).path())
 const samples=csv.toString().trim().split(/\r?\n/).slice(1).map(s=>s.split(','))
 assert.equal(samples.length,26)
 const accepted=samples.filter(r=>r[5]==='Accepted')
 assert.equal(accepted.length,24)
 const expected=accepted.filter(r=>+r[1]-Number(accepted[0][1])<=2)
 await page.goto(host+'/workspace')
 await page.locator('.hm-choices a[href$="#bench"]').click()
 await page.waitForSelector('#analysis:not([inert]) #file')
 await page.setInputFiles('#file',{name:'practice.csv',mimeType:'text/csv',buffer:csv})
 await page.waitForSelector('#saveResiduals:enabled')
 const text=await page.innerText('#diagnostic')
 assert(text.includes(expected.length+' aligned')&&text.includes('2 rejected or missing'),text)
 const residual=page.waitForEvent('download')
 await page.click('#saveResiduals')
 const lines=(await readFile(await (await residual).path(),'utf8')).trim().split(/\r?\n/).slice(1)
 assert.equal(lines.length,expected.length)
 for(const [i,line] of lines.entries()){
  const [source,t,y,pred,error]=line.split(',').map(Number)
  assert.equal(source,samples.indexOf(expected[i])+2)
  assert.equal(t,+expected[i][1]-Number(accepted[0][1]))
  assert.equal(y,+expected[i][2]-Number(accepted[0][2]))
  assert(Math.abs(y-pred-error)<1e-9)
 }
 console.log('Tracker practice to bench residuals passed.',text)
}
