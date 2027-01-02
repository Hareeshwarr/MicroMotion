import assert from 'node:assert/strict'

// This path runs against the unpacked app in CI or a release origin with BASE.
export async function verifyExperience(page,host){
 const $=s=>page.locator(s)
 await page.goto(host+'/')
 assert.equal(await $('.front-fast a').count(),8)
 const initial=await $('html').getAttribute('data-theme')
 for(const theme of ['light','dark']){
  await page.goto(host+'/?theme='+theme)
  const light=theme==='light'
  assert.equal(await $('.front-stage').evaluate(el=>getComputedStyle(el).backgroundColor),light?'rgb(255, 255, 255)':'rgb(5, 5, 5)')
  assert.equal(await $('#theme').getAttribute('aria-label'),light?'Switch to Carbon':'Switch to Ink on white')
  assert.equal(await $('#particles').evaluate(el=>getComputedStyle(el).mixBlendMode),light?'multiply':'lighten')
 }
 await page.goto(host+'/')
 assert.equal(await $('html').getAttribute('data-theme'),initial)
 await $('#particles').press('PageUp')
 assert.equal(await $('#degrees').textContent(),'045°')
 assert.match(await $('#resetView').getAttribute('aria-label'),/^045°/)
 await $('#resetView').click()
 assert.equal(await $('#particles').getAttribute('aria-valuenow'),'0')
 await $('#nextFig').click()
 assert.equal(await $('#figLink').getAttribute('href'),'/investigations/helix')
 await $('#prevFig').click()
 await $('.front-studies a[href="/research#hubNote"]').click()
 await $('#hubTime:not(:empty)').waitFor()
 await $('#hubTrack').selectOption('6')
 await $('#hubFrame').press('ArrowLeft')
 assert.equal(await $('#hubTime').textContent(),'1.92 s')
 await $('#hubInspect').click()
 await $('#plForm:enabled').waitFor()
 assert.equal(await $('#plTrack').inputValue(),'6')
 assert.equal(await $('#plFrame').textContent(),'0 → 1.92 s')
 await page.goto(host+'/')
 await $('#search').click()
 for(const view of ['recent','favourites','quick']){
  const chip=$('[data-view="'+view+'"]')
  await chip.click()
  assert.equal(await chip.getAttribute('aria-pressed'),'true')
 }
 await $('#term').fill('semantic scholar')
 await $('#results a[href="/research/library"]').waitFor()
 await $('#eraseTerm').click()
 assert.equal(await $('#term').inputValue(),'')
 await $('#close').click()
 await $('.front-cta .btn').click()
 await $('#pickStudy').selectOption('helix')
 assert.equal(new URL(page.url()).searchParams.get('study'),'helix')
 await page.reload()
 assert.equal(await $('.hm-study:visible').getAttribute('data-study'),'helix')
 for(const [name,n] of [['Nano',3],['Micro',7],['Milli',2],['Featured',4]]){
  await $('.hm-sizes button').filter({hasText:name}).click()
  assert.equal(await $('.hm-shelf a:visible').count(),n)
 }
 console.log('View controls, command search, study deep link and model filters passed.')
}
