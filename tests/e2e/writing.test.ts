import { expect, test } from 'vitest'
import { app, body, click, fillForm, launch, page, problems, remote, reportFailure, shot } from './helpers'

test('yazma akışı: hiçbir yazı kaybolmaz', { timeout: 55000 }, async () => {
  reportFailure()
  await launch()
  await click('İlk projeni oluştur')
  await fillForm('İskeletler Şatosu', 'Ğ, ş, ı ve İ harfleriyle bir deneme.', 'Projeyi oluştur')
  await click('Yeni proje')
  await fillForm('Şafaktan Önce', '', 'Projeyi oluştur')
  await shot('1-kitaplik')

  await page.locator('.volume', { hasText: 'İskeletler' }).click()
  await click('İlk hikayeni oluştur')
  await shot('2-form').catch(() => undefined)
  await fillForm('Kemik Bahçesi', 'Şatonun son bekçisi, bahçede gömülü olanların adlarını bir bir öğrenir.', 'Hikayeyi oluştur')
  await shot('3-hikayeler')
  await page.locator('.contents-main').click()

  // Birinci bölüm: adı yaz, Enter ile metne geç, biçim ve sahne arası kullan.
  await click('İlk bölümü yaz')
  await page.getByRole('textbox', { name: 'Bölüm adı' }).waitFor()
  await page.keyboard.type('Çan Sustuğunda')
  await page.keyboard.press('Enter')
  // Enter'dan hemen sonra yazılan harfler başlıkta kalmamalı.
  await page.keyboard.type('Şatonun çanı o gece üç kez çaldı, sonra bir daha hiç çalmadı. Işıklar birer birer sönerken Itır, avluda kalan son meşaleyi eline aldı ve bahçeye inen basamakları saymaya başladı.')
  await page.keyboard.press('Enter')
  await page.keyboard.type('— Kim var orada, dedi. Sesi taşlara çarpıp geri döndü.')
  await page.keyboard.press('Enter')
  await click('Sahne arası')
  await page.keyboard.type('Sabah olduğunda bahçede yeni bir mezar vardı. Toprağı hâlâ nemliydi ve taşın üzerinde kendi adı yazıyordu.')
  await click('İtalik')
  await page.keyboard.type(' Henüz değil.')

  // Kayıt beklemeden bölüm değiştir.
  await click('Yeni bölüm')
  await page.locator('.page-numeral', { hasText: 'ii' }).waitFor()
  await page.keyboard.type('Bekçi')
  await page.keyboard.press('Enter')
  await page.keyboard.type('İkinci bölüm.')
  await page.getByRole('button', { name: 'Çan Sustuğunda' }).click()
  await body().getByText('Henüz değil.').waitFor()
  expect(await body().locator('hr').count()).toBe(1)
  expect(await body().locator('em').textContent()).toContain('Henüz değil.')
  await page.getByText('Kaydedildi').waitFor()
  await shot('4-editor')

  // Yazar yazmaz uygulamayı kapat.
  await body().locator('p').last().click()
  await page.keyboard.press('Control+End')
  await page.keyboard.type(' SON SÖZ')
  await app!.close()

  await launch()
  await page.locator('.volume', { hasText: 'İskeletler' }).click()
  await page.locator('.contents-main').click()
  await page.getByText('Taslak, 2 kelime').waitFor()
  await click('Yukarı taşı: Bekçi')
  await page.locator('.contents-row', { hasText: 'Bekçi' }).locator('.numeral', { hasText: /^I$/ }).waitFor()
  await page.locator('.contents-row').nth(0).dragTo(page.locator('.contents-row').nth(1))
  await page.locator('.contents-row', { hasText: 'Bekçi' }).locator('.numeral', { hasText: /^II$/ }).waitFor()
  await shot('5-bolumler')
  await page.locator('.contents-main', { hasText: 'Çan' }).click()
  await body().getByText('SON SÖZ').waitFor()
  await page.getByLabel('Bölüm durumu').selectOption('done')
  await click('Bölümler')
  await page.getByText('Bitti,', { exact: false }).waitFor()

  // Silinen bölüm çöp kutusundan geri gelir.
  await click('Sil: Bekçi')
  await click('Bölümü sil')
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  await page.locator('.contents-row', { hasText: 'Bekçi' }).waitFor({ state: 'detached' })
  await click('Kitaplık')
  await click('Çöp kutusu')
  await shot('6-cop-kutusu')
  await click('Geri getir: Bekçi')
  await page.getByText('Çöp kutusu boş.').waitFor()

  expect(await page.evaluate(() => typeof (globalThis as { require?: unknown }).require)).toBe('undefined')
  expect(remote).toEqual([])
  expect(problems).toEqual([])
})
