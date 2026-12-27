import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, sep } from 'node:path'
import type { Plugin } from 'vite'

const found = new Map<string, string>()

/** Dosyanın ait olduğu paketin klasörü */
function packageOf(id: string): string | null {
  const path = id.replace(/^\0/, '').split('?')[0]!
  if (!path.includes('node_modules')) return null
  for (let dir = dirname(path); dir.includes('node_modules'); dir = dirname(dir)) {
    // Alt klasörlerdeki package.json dosyalarında ad ve sürüm bulunmaz.
    if (existsSync(join(dir, 'package.json')) && JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).version) return dir
  }
  return null
}

function describe(dir: string): [string, string] {
  const { name, version, license } = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as Record<string, string>
  const texts = readdirSync(dir)
    .filter((file) => /^(licen[cs]e|copying|notice|ofl)/i.test(file))
    .map((file) => readFileSync(join(dir, file), 'utf8').trim())
  if (!texts.length && !license) throw new Error(`${name}: lisansı bulunamadı (${dir.split(sep).join('/')})`)
  return [`${name}@${version}`, `${name} ${version} (${license ?? 'see below'})\n\n${texts.join('\n\n') || 'License: ' + license}`]
}

/** Bazı paketler (docx) bağımlılıklarını kendi dosyasına gömer, onlar modül olarak görünmez. */
function add(dir: string): void {
  const [key, text] = describe(dir)
  if (found.has(key)) return
  found.set(key, text)
  const { dependencies = {} } = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as { dependencies?: Record<string, string> }
  for (const name of Object.keys(dependencies).filter((item) => !item.startsWith('@types/'))) {
    const inside = [join(dir, 'node_modules', name), join('node_modules', name)].find((path) => existsSync(path))
    if (inside) add(inside)
  }
}

/** Uygulamaya derlenen bütün paketlerin lisans metinlerini tek dosyada toplar. */
export const notices = (): Plugin => ({
  name: 'notices',
  apply: 'build',
  generateBundle() {
    for (const id of this.getModuleIds()) {
      const dir = packageOf(id)
      if (dir) add(dir)
    }
    const line = `\n\n${'-'.repeat(72)}\n\n`
    const list = [...found].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, text]) => text)
    mkdirSync('out', { recursive: true })
    writeFileSync(
      'out/THIRD-PARTY-LICENSES.txt',
      ['WritersNook includes the following packages. Electron and Chromium are covered by LICENSE.electron.txt and LICENSES.chromium.html.', ...list].join(line) + '\n'
    )
  }
})
