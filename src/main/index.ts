import { app, BrowserWindow, dialog, ipcMain, Menu, net, protocol } from 'electron'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { IMAGE_SCHEME, methods, type Result, type Stores } from '../shared/api'
import { backupContents, listBackups, restoreProject, safetyBackup } from './db/backups'
import { chapterStore } from './db/chapters'
import { entryStore } from './db/entries'
import { graphStore } from './db/graph'
import { noteStore } from './db/notes'
import { projectStore } from './db/projects'
import { relationStore } from './db/relations'
import { replaceStore } from './db/replace'
import { searchStore } from './db/search'
import { storyStore } from './db/stories'
import { trashStore } from './db/trash'
import { versionStore } from './db/versions'
import { exportStore } from './export'
import { imageStore, isImageName } from './images'
import { createStorage, type Library } from './storage/storage'

const isDev = !app.isPackaged
const devUrl = isDev ? process.env['ELECTRON_RENDERER_URL'] : undefined

// Geliştirme ve testler gerçek yazıların durduğu klasöre dokunmaz.
const userData = process.env['WRITERSNOOK_DATA_DIR'] || join(app.getPath('appData'), isDev ? 'WritersNook-dev' : 'WritersNook')
app.setPath('userData', userData)
// Kurulumdaki kısayolla aynı kimlik, görev çubuğunda tek simge olsun.
app.setAppUserModelId('com.writersnook.app')

// Bazı ekran kartı sürücüleri açılışta takılıyor ve Chromium vazgeçmeden önce iki dakika bekliyor.
// Yazı için yazılımla çizim yeterli.
app.disableHardwareAcceleration()

protocol.registerSchemesAsPrivileged([
  { scheme: IMAGE_SCHEME, privileges: { standard: true, secure: true } }
])

let mainWindow: BrowserWindow | undefined

type Handlers = Record<string, Record<string, (...args: unknown[]) => unknown>>

/** Klasör değişince kitaplık da değişir, bu yüzden store her çağrıda yeniden bulunur. */
function registerStores(current: () => Partial<Stores>): void {
  for (const [name, names] of Object.entries(methods)) {
    for (const method of names) {
      const channel = `${name}:${method}`
      ipcMain.handle(channel, async (_event, ...args): Promise<Result<unknown>> => {
        try {
          const store = (current() as Handlers)[name]
          if (!store) throw new Error('Your writing is not open.')
          return { ok: true, value: await store[method]!(...args) }
        } catch (error) {
          console.error(channel, error)
          return { ok: false, error: message(error) }
        }
      })
    }
  }
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** Pencere, arayüz bekleyen yazıları kaydettiğini bildirmeden kapanmaz. */
function flushBeforeClose(window: BrowserWindow): void {
  let asking = false

  async function finish(error: string | null): Promise<void> {
    if (!asking) return
    clearTimeout(timer)
    if (error !== null) {
      const { response } = await dialog.showMessageBox(window, {
        type: 'warning',
        title: 'WritersNook',
        message: 'Your latest changes could not be saved.',
        detail: error,
        buttons: ['Go back', 'Close without saving'],
        defaultId: 0,
        cancelId: 0,
        noLink: true
      })
      asking = false
      if (response === 0) return
    }
    window.destroy()
  }

  let timer: NodeJS.Timeout | undefined
  const onFlushed = (_event: unknown, error: string | null): void => void finish(error)
  ipcMain.on('app:flushed', onFlushed)
  window.on('closed', () => ipcMain.off('app:flushed', onFlushed))

  window.on('close', (event) => {
    if (window.webContents.isCrashed()) return
    event.preventDefault()
    if (asking) return
    asking = true
    window.webContents.send('app:before-close')
    timer = setTimeout(() => void finish('The app is not responding.'), 5000)
  })
}

function createWindow(): void {
  const window = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 860,
    minHeight: 600,
    // Hemen görünür: hazırlık uzarsa uygulama açılmıyor sanılmasın.
    backgroundColor: '#000000',
    // Kurulan uygulamada simge exe dosyasının içindedir.
    ...(isDev && { icon: join(app.getAppPath(), 'build/icon.ico') }),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      // Chromium, Windows'ta yazım sözlüklerini internetten indirir.
      spellcheck: false
    }
  })
  mainWindow = window
  window.on('closed', () => (mainWindow = undefined))
  flushBeforeClose(window)
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', (event) => event.preventDefault())

  if (devUrl) void window.loadURL(devUrl)
  else void window.loadFile(join(__dirname, '../renderer/index.html'))
}

/** Dışa aktarmanın görselleri ve PDF sayfalarını hazırladığı gizli pencere */
async function openPrintPage(): Promise<BrowserWindow> {
  const window = new BrowserWindow({
    show: false,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false }
  })
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  if (devUrl) await window.loadURL(`${devUrl}/print.html`)
  else await window.loadFile(join(__dirname, '../renderer/print.html'))
  return window
}

function libraryStores({ db, file, images, backupDirs }: Library): Omit<Stores, 'storage' | 'window'> {
  return {
    projects: projectStore(db),
    stories: storyStore(db),
    chapters: chapterStore(db),
    versions: versionStore(db),
    entries: entryStore(db),
    relations: relationStore(db),
    notes: noteStore(db),
    search: searchStore(db),
    replace: replaceStore(db, () => safetyBackup(db, backupDirs()[0]!, 'replace')),
    backups: {
      list: () => listBackups(backupDirs()),
      inspect: (name) => backupContents(db, backupDirs(), name),
      restore(name, projectId) {
        restoreProject(db, file, backupDirs(), name, projectId)
        return null
      }
    },
    exporter: exportStore(db, images, openPrintPage),
    graph: graphStore(db),
    images: imageStore(images),
    trash: trashStore(db)
  }
}

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    // Dışa aktarırken bir de gizli pencere vardır.
    const window = BrowserWindow.getAllWindows().find((item) => item.isVisible() || item.isMinimized())
    if (window?.isMinimized()) window.restore()
    window?.focus()
  })

  let stores: Partial<Stores> = {}
  let backupWarned = false
  const storage = createStorage({
    userData,
    // Kaynak koddan çalıştırırken yazılanlar kurulan uygulamaya alınabilsin.
    earlierUserData: isDev ? null : `${userData}-dev`,
    appFolder: isDev ? null : dirname(app.getPath('exe')),
    onOpen: (library) => (stores = libraryStores(library)),
    onReload: () => mainWindow?.webContents.reload(),
    onBackupError(error) {
      console.error('daily backup', error)
      if (!backupWarned) dialog.showErrorBox('Daily backup failed', `Your writing is saved. Only the backup copy could not be created.\n\n${message(error)}`)
      backupWarned = true
    }
  })

  void app.whenReady().then(() => {
    // nook-image://local/<dosya adı>. Yalnızca kendi ürettiğimiz adlar kabul edilir.
    protocol.handle(IMAGE_SCHEME, (request) => {
      const name = new URL(request.url).pathname.slice(1)
      const images = storage.library()?.images
      if (!images || !isImageName(name)) return new Response(null, { status: 404 })
      return net.fetch(pathToFileURL(join(images, name)).href).catch(() => new Response(null, { status: 404 }))
    })

    const always: Partial<Stores> = {
      storage: storage.store,
      window: {
        setFullScreen(on) {
          mainWindow?.setFullScreen(on === true)
          return null
        }
      }
    }
    registerStores(() => ({ ...stores, ...always }))
    storage.open()
    // Uygulama günlerce açık kalabilir.
    setInterval(() => void storage.backUp(), 60 * 60 * 1000)

    if (!isDev) Menu.setApplicationMenu(null)
    createWindow()
  })

  app.on('window-all-closed', () => app.quit())
  app.on('will-quit', () => storage.close())
}
