import assert from 'node:assert/strict'

// The page has already loaded an original ride with sound off.
export async function checkCompactHelm(page,site) {
  for(const [width,height] of [[890,453],[320,568]]) {
    await page.setViewportSize({width,height})
    await page.locator('#helm-toggle').waitFor()
    const header=await page.locator('#overlay header').boundingBox()
    assert.ok(header.height<=54,'The resting header must fit one touch row')
    for(const id of ['map','helm-toggle','readings']) {
      const r=await page.locator('#'+id).boundingBox()
      assert.ok(r && r.x>=0 && r.x+r.width<=width,'Keep '+id+' on screen')
      if(id!=='readings') assert.ok(r.height>=44 && r.width>=44)
    }
    assert.equal(await page.isVisible('#settings'),false)
    await page.locator('#helm-toggle').press('Space')
    await page.click('#settings')
    await page.locator('#tuning[open]').waitFor()
    await page.keyboard.press('Escape')
    assert.equal(await page.isVisible('#settings'),false)
    await page.click('#helm-toggle')
    await page.keyboard.press('Escape')
    assert.equal(await page.isVisible('#trails'),false)
    await page.click('#helm-toggle')
    const before=await page.getAttribute('#trails','aria-pressed')
    await page.click('#trails')
    assert.notEqual(await page.getAttribute('#trails','aria-pressed'),before)
  }
  await page.click('#helm-toggle')
  await page.setViewportSize({width:1440,height:1000})
  await page.locator('#helm-toggle').waitFor({state:'hidden'})
  assert.ok(await page.isVisible('#settings'))
  // Use a real child frame. External mode deliberately hides manual controls.
  await page.goto(site+'blog/')
  await page.evaluate(src=>{
    const frame=document.createElement('iframe')
    frame.width='720';frame.height='368';frame.src=src;document.body.prepend(frame)
  },site+'?control=external#Stillwater/Aurora')
  const game=page.frameLocator('iframe')
  await game.locator('body.external #helm-toggle').click()
  assert.ok(await game.locator('#open-stats').isVisible())
  for(const id of ['drive','row','auto','studio','debug']) assert.equal(await game.locator('#'+id).isVisible(),false)
  await game.locator('#open-stats').click()
  await game.locator('#stats[open]').waitFor()
  await page.goto(site)
}
