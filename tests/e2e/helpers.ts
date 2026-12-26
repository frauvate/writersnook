import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { _electron, type ElectronApplication, type Page } from 'playwright-core'
import { afterAll, beforeAll, onTestFailed } from 'vitest'

const shots = process.env['SCREENSHOT_DIR']
export let dir: string
export let app: ElectronApplication | undefined
export let page: Page
export const remote: string[] = []
export const problems: string[] = []

export async function launch() {
  app = await _electron.launch({
    args: [resolve('.')],
    env: { ...(process.env as Record<string, string>), WRITERSNOOK_DATA_DIR: dir }
  })
  page = await app.firstWindow()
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
})
afterAll(async () => {
  await app?.close()
  rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
})

export async function fillForm(title: string, description: string, submit: string) {
  await page.getByLabel('Ad', { exact: true }).fill(title)
  await page.getByRole('dialog').locator('textarea').fill(description)
  await page.getByRole('button', { name: submit }).click()
  await page.getByRole('dialog').waitFor({ state: 'detached' })
}

export const click = (name: string, exact = true) => page.getByRole('button', { name, exact }).click()
export const body = () => page.getByRole('textbox', { name: 'Bölüm metni' })

export function reportFailure(): void {
  onTestFailed(async () => {
    await shot('hata')
    console.log(await page.locator('body').innerText())
  })
}
