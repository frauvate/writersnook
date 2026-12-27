import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { openDatabase } from '../../src/main/db/database'
import { projectStore } from '../../src/main/db/projects'
import { app, body, click, dir, fillForm, item, launch, main, menu, page, problems, remote, reportFailure, shot } from './helpers'

const IMAGE = '0b8f7a52-6c1e-4d7e-9a53-1f2e3d4c5b6a.png'
const choose = (path: string) =>
  app!.evaluate(({ dialog }, picked) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [picked] })
  }, path)
const pick = async (what: string, path: string) => {
  await choose(path)
  await page.getByRole('button', { name: what }).click()
}
const settings = () => JSON.parse(readFileSync(join(dir, 'location.json'), 'utf8'))

test('yazıların yeri: ilk açılış, taşıma, kayıp disk, yedekten kurma', { timeout: 55000 }, async () => {
  reportFailure()
  for (const name of readdirSync(dir)) rmSync(join(dir, name), { recursive: true })
  const [e, f, g] = ['E', 'F', 'G'].map((name) => join(dir, 'diskler', name)) as [string, string, string]
  for (const disk of [e, f, g]) {
    mkdirSync(disk, { recursive: true })
    writeFileSync(join(disk, 'baska.txt'), 'x')
  }
  const library = join(e, 'WritersNook Library')
  const backups = join(f, 'WritersNook Backups')

  // İlk açılış sormadan hiçbir şey oluşturmaz.
  await launch()
  await page.getByRole('heading', { name: 'Where should your writing live?' }).waitFor()
  expect(existsSync(join(dir, 'writersnook.db'))).toBe(false)
  await shot('57-ilk-acilis')
  await pick('Choose folder: Your writing', e)
  await page.getByText(library).waitFor()
  await pick('Choose folder: Backups', f)
  await page.getByText(backups).waitFor()
  await shot('58-klasorler')
  await click('Start writing')
  await click('Create your first project')
  await fillForm('İskeletler Şatosu', '', 'Create project')
  expect(settings()).toEqual({ data: library, backups })
  expect(existsSync(join(library, 'writersnook.db'))).toBe(true)
  await expect.poll(() => readdirSync(backups).filter((name) => name.endsWith('.db')).length).toBe(1)
  await page.locator('.volume').click()
  await menu('New story')
  await fillForm('Yol', '', 'Create story')
  await menu('New chapter: Yol')
  await page.getByRole('textbox', { name: 'Chapter title' }).waitFor()
  await page.keyboard.type('Eşik')
  await page.keyboard.press('Enter')
  await page.keyboard.type('Itır uyumadı.')
  mkdirSync(join(library, 'images'))
  writeFileSync(join(library, 'images', IMAGE), 'x')

  // Taşıma: az önce yazılan da gider, eskisi yerinde kalır.
  await menu('Storage')
  await main().getByText(library).waitFor()
  await shot('59-depo')
  await pick('Change folder: Your writing', g)
  await page.getByRole('dialog').getByText('are copied to this folder').waitFor()
  await page.waitForTimeout(250)
  await shot('60-tasima')
  await click('Copy and use this folder')
  const moved = join(g, 'WritersNook Library')
  await page.locator('.volume').click()
  await menu('Yol')
  await item('Eşik').click()
  await expect.poll(() => body().textContent()).toBe('Itır uyumadı.')
  expect(settings()).toEqual({ data: moved, backups })
  expect(existsSync(join(library, 'writersnook.db'))).toBe(true)
  expect(readdirSync(join(moved, 'images'))).toEqual([IMAGE])
  await expect.poll(() => existsSync(join(backups, 'images', IMAGE))).toBe(true)
  await body().click()
  await page.keyboard.press('Control+End')
  await page.keyboard.type(' Yeni yerde.')
  await app!.close()

  // İki disk de takılı değil: boş kitaplık açılmaz.
  renameSync(g, `${g}-yok`)
  renameSync(f, `${f}-yok`)
  await launch()
  await page.getByRole('heading', { name: 'Your writing is not where it was' }).waitFor()
  await shot('61-kayip-disk')
  await click('Try again')
  await page.getByText('still not there').waitFor()
  expect(existsSync(g)).toBe(false)
  renameSync(`${g}-yok`, g)
  await click('Try again')
  await page.locator('.volume').click()
  await menu('Yol')
  await item('Eşik').click()
  await expect.poll(() => body().textContent()).toBe('Itır uyumadı. Yeni yerde.')

  // Yedek diski yokken yedekler yazıların yanına düşer.
  await page.getByRole('button', { name: /^Storage.*Backup disk not found/ }).click()
  await main().getByText('This folder cannot be found').waitFor()
  await shot('62-yedek-diski-yok')
  expect(readdirSync(join(moved, 'backups')).filter((name) => name.endsWith('.db'))).toHaveLength(1)
  expect(existsSync(f)).toBe(false)
  renameSync(`${f}-yok`, f)
  await pick('Change folder: Backups', backups)
  await main().getByText('This folder cannot be found').waitFor({ state: 'detached' })
  // Bugünün yedeği projeden önce alınmıştı; silinince açılışta dolusu alınır.
  await app!.close()
  rmSync(join(backups, readdirSync(backups).find((name) => name.startsWith('gunluk'))!))
  await launch()
  await expect.poll(() => readdirSync(backups).filter((name) => name.endsWith('.db')).length).toBe(1)
  await app!.close()

  // Disk bozuldu: öbür diskteki yedekten görselleriyle yeniden kurulur.
  rmSync(g, { recursive: true })
  await launch()
  await pick('Choose folder: Your writing', join(dir, 'diskler'))
  await page.getByRole('radio', { name: /Start from the backup of/ }).waitFor()
  expect(await page.getByRole('radio', { name: /Start from the backup of/ }).isChecked()).toBe(true)
  await shot('63-yedekten-kur')
  await click('Copy and start writing')
  await page.locator('.volume').click()
  await menu('Yol')
  await item('Eşik').click()
  await expect.poll(() => body().textContent()).toBe('Itır uyumadı. Yeni yerde.')
  expect(existsSync(join(dir, 'diskler', 'WritersNook Library', 'images', IMAGE))).toBe(true)

  // İçinde kitaplık olan klasör seçilince o açılır, üzerine yazılmaz.
  const other = join(dir, 'diskler', 'baska')
  const old = openDatabase(join(other, 'writersnook.db'))
  projectStore(old).create({ title: 'Eski Roman', description: '' })
  old.close()
  await menu('Storage')
  await pick('Change folder: Your writing', other)
  await page.getByRole('dialog').getByText('“Eski Roman”').waitFor()
  await click('Open this library')
  await page.locator('.volume', { hasText: 'Eski Roman' }).waitFor()
  await app!.close()

  // Bozuk ayar dosyası ilk açılış sayılmaz.
  writeFileSync(join(dir, 'location.json'), '{')
  await launch()
  await page.getByRole('heading', { name: 'Your writing could not be opened' }).waitFor()
  await pick('Choose folder: Your writing', other)
  await click('Open this library')
  await page.locator('.volume', { hasText: 'Eski Roman' }).waitFor()
  expect(remote).toEqual([])
  expect(problems).toEqual([])
})
