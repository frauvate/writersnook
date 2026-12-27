import { app, BrowserWindow, dialog, ipcMain, Menu, net, protocol, shell } from 'electron'
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { DatabaseSync } from 'node:sqlite'
import { IMAGE_SCHEME, methods, type Result, type Stores } from '../shared/api'
import { backupContents, listBackups, restoreProject, safetyBackup } from './db/backups'
import { chapterStore } from './db/chapters'
import { dailyBackup } from './db/daily-backup'
import { openDatabase } from './db/database'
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

const isDev = !app.isPackaged
const devUrl = isDev ? process.env['ELECTRON_RENDERER_URL'] : undefined

// Geliştirme ve testler gerçek yazıların durduğu klasöre dokunmaz.
app.setPath(
  'userData',
  (isDev && process.env['WRITERSNOOK_DATA_DIR']) ||
    join(app.getPath('appData'), isDev ? 'WritersNook-dev' : 'WritersNook')
)

protocol.registerSchemesAsPrivileged([
  { scheme: IMAGE_SCHEME, privileges: { standard: true, secure: true } }
])

let db: DatabaseSync | undefined
let mainWindow: BrowserWindow | undefined

function registerStores(stores: Stores): void {
  for (const [name, store] of Object.entries(stores)) {
    for (const method of methods[name as keyof Stores]) {
      const channel = `${name}:${method}`
      ipcMain.handle(channel, async (_event, ...args): Promise<Result<unknown>> => {
        try {
          return { ok: true, value: await store[method](...args) }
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
    show: false,
    backgroundColor: '#000000',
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
  window.once('ready-to-show', () => window.show())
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

let backupWarned = false
function backupDaily(database: DatabaseSync, file: string): void {
  try {
    dailyBackup(database, file)
  } catch (error) {
    console.error('daily backup', error)
    if (!backupWarned) dialog.showErrorBox('Daily backup failed', `Your writing is saved. Only the backup copy could not be created.\n\n${message(error)}`)
    backupWarned = true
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

  void app.whenReady().then(() => {
    const file = join(app.getPath('userData'), 'writersnook.db')
    try {
      db = openDatabase(file)
    } catch (error) {
      dialog.showErrorBox(
        'The database could not be opened',
        `Your writing was not touched.\n\nFile: ${file}\n\n${message(error)}`
      )
      app.exit(1)
      return
    }

    const images = join(app.getPath('userData'), 'images')
    // nook-image://local/<dosya adı>. Yalnızca kendi ürettiğimiz adlar kabul edilir.
    protocol.handle(IMAGE_SCHEME, (request) => {
      const name = new URL(request.url).pathname.slice(1)
      if (!isImageName(name)) return new Response(null, { status: 404 })
      return net.fetch(pathToFileURL(join(images, name)).href).catch(() => new Response(null, { status: 404 }))
    })

    const database = db
    registerStores({
      projects: projectStore(db),
      stories: storyStore(db),
      chapters: chapterStore(db),
      versions: versionStore(db),
      entries: entryStore(db),
      relations: relationStore(db),
      notes: noteStore(db),
      search: searchStore(db),
      replace: replaceStore(db, () => safetyBackup(database, file, 'replace')),
      backups: {
        list: () => listBackups(file),
        inspect: (name) => backupContents(database, file, name),
        restore(name, projectId) {
          restoreProject(database, file, name, projectId)
          return null
        },
        reveal() {
          const dir = join(dirname(file), 'backups')
          mkdirSync(dir, { recursive: true })
          void shell.openPath(dir)
          return null
        }
      },
      exporter: exportStore(db, images, openPrintPage),
      graph: graphStore(db),
      images: imageStore(images),
      trash: trashStore(db),
      window: {
        setFullScreen(on) {
          mainWindow?.setFullScreen(on === true)
          return null
        }
      }
    })
    backupDaily(db, file)
    // Uygulama günlerce açık kalabilir.
    setInterval(() => db && backupDaily(db, file), 60 * 60 * 1000)

    if (!isDev) Menu.setApplicationMenu(null)
    createWindow()
  })

  app.on('window-all-closed', () => app.quit())
  app.on('will-quit', () => db?.close())
}
