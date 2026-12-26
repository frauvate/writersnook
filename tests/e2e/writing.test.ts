import { expect, test } from 'vitest'
import { app, body, click, fillForm, item, launch, main, menu, page, problems, remote, reportFailure, shot } from './helpers'

test('yazma akışı: hiçbir yazı kaybolmaz', { timeout: 55000 }, async () => {
  reportFailure()
  await launch()
  await click('Create your first project')
  await fillForm('İskeletler Şatosu', 'Ğ, ş, ı ve İ harfleriyle bir deneme.', 'Create project')
  await click('New project')
  await fillForm('Şafaktan Önce', '', 'Create project')
  await shot('1-kitaplik')

  await page.locator('.volume', { hasText: 'İskeletler' }).click()
  await click('Create your first story')
  await shot('2-form').catch(() => undefined)
  await fillForm('Kemik Bahçesi', 'Şatonun son bekçisi, bahçede gömülü olanların adlarını bir bir öğrenir.', 'Create story')
  await shot('3-hikayeler')
  await page.locator('.contents-main').click()

  // Birinci bölüm: adı yaz, Enter ile metne geç, biçim ve sahne arası kullan.
  await click('Write the first chapter')
  await page.getByRole('textbox', { name: 'Chapter title' }).waitFor()
  await page.keyboard.type('Çan Sustuğunda')
  await page.keyboard.press('Enter')
  // Enter'dan hemen sonra yazılan harfler başlıkta kalmamalı.
  await page.keyboard.type('Şatonun çanı o gece üç kez çaldı, sonra bir daha hiç çalmadı. Işıklar birer birer sönerken Itır, avluda kalan son meşaleyi eline aldı ve bahçeye inen basamakları saymaya başladı.')
  await page.keyboard.press('Enter')
  await page.keyboard.type('— Kim var orada, dedi. Sesi taşlara çarpıp geri döndü.')
  await page.keyboard.press('Enter')
  await click('Scene break')
  await page.keyboard.type('Sabah olduğunda bahçede yeni bir mezar vardı. Toprağı hâlâ nemliydi ve taşın üzerinde kendi adı yazıyordu.')
  await click('Italic')
  await page.keyboard.type(' Henüz değil.')

  // Kayıt beklemeden bölüm değiştir.
  await menu('New chapter: Kemik Bahçesi')
  await page.locator('.page-numeral', { hasText: 'ii' }).waitFor()
  await page.keyboard.type('Bekçi')
  await page.keyboard.press('Enter')
  await page.keyboard.type('İkinci bölüm.')
  await item('Çan Sustuğunda').click()
  await body().getByText('Henüz değil.').waitFor()
  expect(await body().locator('hr').count()).toBe(1)
  expect(await body().locator('em').textContent()).toContain('Henüz değil.')
  await page.getByText('Saved').waitFor()
  await shot('4-editor')

  // Yazar yazmaz uygulamayı kapat.
  await body().locator('p').last().click()
  await page.keyboard.press('Control+End')
  await page.keyboard.type(' SON SÖZ')
  await app!.close()

  await launch()
  await page.locator('.volume', { hasText: 'İskeletler' }).click()
  await page.locator('.contents-main').click()
  await main().getByText('Draft, 2 words').waitFor()
  await click('Move up: Bekçi')
  await page.locator('.contents-row', { hasText: 'Bekçi' }).locator('.numeral', { hasText: /^I$/ }).waitFor()
  await page.locator('.contents-row').nth(0).dragTo(page.locator('.contents-row').nth(1))
  await page.locator('.contents-row', { hasText: 'Bekçi' }).locator('.numeral', { hasText: /^II$/ }).waitFor()
  await shot('5-bolumler')
  await page.locator('.contents-main', { hasText: 'Çan' }).click()
  await body().getByText('SON SÖZ').waitFor()
  await page.getByLabel('Chapter status').selectOption('done')
  await menu('Kemik Bahçesi')
  await main().getByText('Done,').waitFor()

  // Silinen bölüm çöp kutusundan geri gelir.
  await click('Delete: Bekçi')
  await click('Delete chapter')
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  await page.locator('.contents-row', { hasText: 'Bekçi' }).waitFor({ state: 'detached' })
  await menu('Trash')
  await shot('6-cop-kutusu')
  await click('Restore: Bekçi')
  await page.getByText('Trash is empty.').waitFor()

  expect(await page.evaluate(() => typeof (globalThis as { require?: unknown }).require)).toBe('undefined')
  expect(remote).toEqual([])
  expect(problems).toEqual([])
})
