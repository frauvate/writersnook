import { expect, test } from 'vitest'
import { app, body, click, fillForm, item, launch, main, menu, page, problems, remote, reportFailure, shot } from './helpers'

const projects = () => page.locator('#pane-projects')
const contents = () => page.locator('#pane-contents')

test('menüler açılıp kapanır ve yazıyla birlikte güncel kalır', { timeout: 55000 }, async () => {
  reportFailure()
  await launch()
  await menu('Yeni proje')
  await fillForm('İskeletler Şatosu', '', 'Projeyi oluştur')
  await menu('Yeni hikaye')
  await fillForm('Kemik Bahçesi', '', 'Hikayeyi oluştur')
  await menu('Yeni karakter')
  await page.getByRole('textbox', { name: 'Ad', exact: true }).fill('Itır')
  await item('Itır').waitFor()
  await menu('Yeni bölüm: Kemik Bahçesi')
  await page.getByRole('textbox', { name: 'Bölüm adı' }).waitFor()
  await page.keyboard.type('Eşik')
  await page.keyboard.press('Enter')
  await page.keyboard.type('Kapı kendiliğinden açıldı.')
  await item('Eşik').getByText('Taslak, 3 kelime').waitFor()
  expect(await page.locator('.desk-foot').textContent()).toBe('3 kelime, 1 dakikadan kısa okuma')

  // İki menü de açıkken biçim araçları üst çubukta, tek satırda durur.
  expect(await projects().isVisible() && await contents().isVisible()).toBe(true)
  const bar = (await page.locator('.topbar').boundingBox())!
  const tools = (await page.getByRole('group', { name: 'Biçim' }).boundingBox())!
  expect(bar.y).toBe(0)
  expect(bar.height).toBeLessThan(60)
  expect(tools.y + tools.height).toBeLessThanOrEqual(bar.height)
  await shot('21-uc-sutun')

  // Kapatmak yazıyı ve imleci bozmaz.
  await page.keyboard.press('Control+1')
  await projects().waitFor({ state: 'hidden' })
  await page.keyboard.type(' İçerisi soğuktu.')
  await click('İçindekiler menüsü')
  await contents().waitFor({ state: 'hidden' })
  expect(await body().textContent()).toBe('Kapı kendiliğinden açıldı. İçerisi soğuktu.')
  const moved = (await page.getByRole('group', { name: 'Biçim' }).boundingBox())!
  expect(moved.x).toBe(tools.x)
  await shot('22-menuler-kapali')

  // Tercih hatırlanır.
  await app!.close()
  await launch()
  await page.locator('.volume').waitFor()
  expect(await projects().isVisible()).toBe(false)
  await click('Projeler menüsü')
  await menu('Yeni proje')
  await fillForm('Şafaktan Önce', '', 'Projeyi oluştur')
  await click('İçindekiler menüsü')
  await contents().getByText('Henüz hikaye yok').waitFor()

  // Yazarken doğrudan başka projeye geçmek yazıyı kaybettirmez.
  await menu('İskeletler Şatosu')
  await menu('Kemik Bahçesi')
  await item('Eşik').click()
  await body().click()
  await page.keyboard.press('Control+End')
  await page.keyboard.type(' SON SÖZ')
  await menu('Şafaktan Önce')
  await contents().getByText('Henüz hikaye yok').waitFor()
  await menu('İskeletler Şatosu')
  await menu('Kemik Bahçesi')
  await main().getByText('Taslak, 7 kelime').waitFor()

  // Dar pencerede aynı anda tek menü.
  await item('Eşik').click()
  await body().getByText('SON SÖZ').waitFor()
  await page.setViewportSize({ width: 860, height: 600 })
  await projects().waitFor({ state: 'hidden' })
  await shot('23-dar-editor')
  await page.keyboard.press('Control+1')
  await contents().waitFor({ state: 'hidden' })
  expect(await projects().isVisible()).toBe(true)
  expect(remote).toEqual([])
  expect(problems).toEqual([])
})
