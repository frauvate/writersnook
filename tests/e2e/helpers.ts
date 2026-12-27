import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { _electron, type ElectronApplication, type Page } from 'playwright-core'
import { afterAll, beforeAll, onTestFailed } from 'vitest'
import { openDatabase } from '../../src/main/db/database'

const shots = process.env['SCREENSHOT_DIR']
const exe = process.env['WRITERSNOOK_EXE']
export let dir: string
export let app: ElectronApplication | undefined
export let page: Page
export const remote: string[] = []
export const problems: string[] = []

export async function launch() {
  app = await _electron.launch({
    // Derlenmiş uygulamayı denemek için: WRITERSNOOK_EXE=dist/win-unpacked/WritersNook.exe
    ...(exe ? { executablePath: resolve(exe), args: [] } : { args: [resolve('.')] }),
    env: { ...(process.env as Record<string, string>), WRITERSNOOK_DATA_DIR: dir }
  })
  page = await app.firstWindow()
  // Gerçek imleç karışmasın: başka bir pencere öne gelince Windows "fare çıktı" olayı gönderir.
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach((w) => w.setIgnoreMouseEvents(true)))
  page.setDefaultTimeout(8000)
  page.on('request', (r) => /^(https?|wss?):/.test(r.url()) && remote.push(r.url()))
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()))
  page.on('pageerror', (e) => problems.push(String(e)))
  await page.reload()
}

export async function shot(name: string) {
  if (shots) await page.screenshot({ path: join(shots, `${name}.png`) })
}

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'writersnook-e2e-'))
  // Kitaplık hazırsa uygulama yerini sormaz. İlk açılış storage.test.ts içinde denenir.
  openDatabase(join(dir, 'writersnook.db')).close()
})
afterAll(async () => {
  await app?.close()
  rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
})

export async function fillForm(title: string, description: string, submit: string) {
  await page.getByLabel('Name', { exact: true }).fill(title)
  await page.getByRole('dialog').locator('textarea').fill(description)
  await page.getByRole('button', { name: submit }).click()
  await page.getByRole('dialog').waitFor({ state: 'detached' })
}

/** Açık sayfadaki, üst çubuktaki veya penceredeki düğme */
export const click = (name: string) => page.locator('main, .topbar, dialog, .floating, .rename-offer').getByRole('button', { name, exact: true }).click()
/** Soldaki iki menüden bir düğme */
export const menu = (name: string) => page.locator('aside').getByRole('button', { name, exact: true }).click()
/** İkinci menüdeki bir bölüm, hikaye, karakter ... */
export const item = (text: string) => page.locator('#pane-contents .nav-item', { hasText: text })
export const main = () => page.locator('main')
export const body = () => page.getByRole('textbox', { name: 'Chapter text' })

export function reportFailure(): void {
  onTestFailed(async () => {
    await shot('hata')
    console.log(await page.locator('body').innerText())
  })
}
