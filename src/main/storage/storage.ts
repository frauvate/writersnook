import { dialog, shell } from 'electron'
import { existsSync, mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import type { Stores } from '../../shared/api'
import type { LatestBackup, StorageStatus } from '../../shared/types'
import { inspect, isBackup, listBackups, locate } from '../db/backups'
import { dailyBackup } from '../db/daily-backup'
import { openDatabase } from '../db/database'
import { backupFolder, checkFolder, DATABASE, hasLibrary, isInside, isSynced, libraryFolder } from './folders'
import { copyFiles, copyImages, copyLibrary, libraryFromBackup } from './library'
import { readSettings, writeSettings, type StorageSettings } from './settings'

/** Açık kitaplık */
export interface Library {
  db: DatabaseSync
  file: string
  images: string
  /** Yedeklerin okunduğu klasörler; yenileri ilkine yazılır. */
  backupDirs: () => string[]
}

interface Options {
  userData: string
  earlierUserData: string | null
  appFolder: string | null
  onOpen: (library: Library) => void
  /** Arayüz baştan başlasın */
  onReload: () => void
  onBackupError: (error: unknown) => void
}

const message = (error: unknown) => (error instanceof Error ? error.message : String(error))

const titlesIn = (path: string, what: string): string[] =>
  inspect(
    path,
    (db) => db.prepare('SELECT title FROM projects WHERE deleted_at IS NULL ORDER BY created_at, rowid').all().map((row) => String(row['title'])),
    what
  )

/** Ayrı klasörün diski takılı değilse yedekler yazıların yanına alınır, hiç alınmamasındansa. */
function backupDirsOf({ data, backups }: StorageSettings): string[] {
  const beside = join(data, 'backups')
  return backups && existsSync(backups) ? [backups, beside] : [beside]
}

/** En yeni sağlam yedek; bozuk olan atlanır. */
function newestBackup(dirs: string[]): (LatestBackup & { dir: string; name: string }) | null {
  for (const { name, date } of listBackups(dirs)) {
    const dir = dirs.find((item) => existsSync(join(item, name)))!
    try {
      return { dir, name, date, projects: titlesIn(locate([dir], name), 'This backup') }
    } catch (error) {
      console.error('backup', name, error)
    }
  }
  return null
}
const latestIn = (dirs: string[]): LatestBackup | null => {
  const found = newestBackup(dirs)
  return found && { date: found.date, projects: found.projects }
}

export function createStorage({ userData, earlierUserData, appFolder, onOpen, onReload, onBackupError }: Options) {
  const settingsFile = join(userData, 'location.json')
  let settings: StorageSettings | null = null
  let library: Library | null = null
  let state: StorageStatus['state'] = 'new'
  let failure: string | null = null
  let busy = false
  /** Arayüz yalnızca kullanıcının seçtiği yolları geri verebilir. */
  const offered = new Set([userData])

  /** Önce yenisi açılır, sonra eskisi kapanır: hata olursa hiçbir şey değişmez. */
  function use(next: StorageSettings, remember: boolean): void {
    const file = join(next.data, DATABASE)
    const db = openDatabase(file, undefined, backupDirsOf(next)[0])
    try {
      if (remember) writeSettings(settingsFile, next)
    } catch (error) {
      db.close()
      throw error
    }
    library?.db.close()
    settings = next
    library = { db, file, images: join(next.data, 'images'), backupDirs: () => backupDirsOf(next) }
    state = 'ready'
    failure = null
    onOpen(library)
  }

  /** Kayıtlı yerdeki kitaplığı açar. Bulamazsa yenisini oluşturmaz. */
  function open(): void {
    try {
      settings = readSettings(settingsFile)
      // Yer seçme özelliğinden önceki sürümler hep burayı kullanıyordu.
      const known = settings ?? (hasLibrary(userData) ? { data: userData, backups: null } : null)
      if (!known) state = 'new'
      else if (hasLibrary(known.data)) use(known, false)
      else state = 'missing'
    } catch (error) {
      state = 'broken'
      failure = message(error)
    }
    void backUp()
  }

  let backingUp = false
  async function backUp(): Promise<void> {
    if (!library || backingUp) return
    backingUp = true
    const { db, images, backupDirs } = library
    try {
      const [dir] = backupDirs()
      dailyBackup(db, dir!)
      // Ayrı diskteki yedek tek başına yetsin diye görseller de gider.
      if (dir === settings?.backups) await copyImages(images, join(dir!, 'images'))
    } catch (error) {
      onBackupError(error)
    } finally {
      backingUp = false
    }
  }

  function earlierLibrary(): string | null {
    if (!earlierUserData) return null
    try {
      const dir = readSettings(join(earlierUserData, 'location.json'))?.data ?? earlierUserData
      return hasLibrary(dir) ? dir : null
    } catch {
      return null
    }
  }

  function picked(path: unknown): string {
    if (typeof path !== 'string' || !offered.has(path)) throw new Error('Choose the folder again.')
    checkFolder(path, appFolder)
    return path
  }

  /** Kopyalama sürerken ikinci bir taşıma başlamaz. */
  async function alone(work: () => Promise<void>): Promise<null> {
    if (busy) throw new Error('The app is still copying your writing.')
    busy = true
    try {
      await work()
    } finally {
      busy = false
    }
    return null
  }

  const store: Stores['storage'] = {
    status() {
      const earlier = state === 'new' ? earlierLibrary() : null
      let earlierTitles: string[] | null = null
      try {
        if (earlier) earlierTitles = titlesIn(join(earlier, DATABASE), 'The earlier library')
      } catch (error) {
        console.error('earlier library', error)
      }
      return {
        state,
        error: failure,
        data: settings?.data ?? (state === 'broken' && !library && !hasLibrary(userData) ? null : userData),
        backups: settings?.backups ?? null,
        backupsMissing: !!settings?.backups && !existsSync(settings.backups),
        earlier: earlierTitles,
        latest: state === 'missing' || state === 'broken' ? latestIn(settings ? backupDirsOf(settings) : [join(userData, 'backups')]) : null
      }
    },

    async pick(what) {
      const { canceled, filePaths } = await dialog.showOpenDialog({
        title: what === 'data' ? 'Choose where to keep your writing' : 'Choose where to keep backups',
        properties: ['openDirectory', 'createDirectory']
      })
      if (canceled || !filePaths[0]) return null
      const path = (what === 'data' ? libraryFolder : backupFolder)(resolve(filePaths[0]))
      checkFolder(path, appFolder)
      const projects = what === 'data' && hasLibrary(path) ? titlesIn(join(path, DATABASE), 'The library in this folder') : null
      offered.add(path)
      return { path, projects, synced: isSynced(path), latest: what === 'backups' ? latestIn([path]) : null }
    },

    start: ({ data, backups, from }) =>
      alone(async () => {
        if (library) throw new Error('Your writing is already open.')
        const next = { data: picked(data), backups: backups === null || backups === settings?.backups ? backups : picked(backups) }
        // Klasörde kitaplık varsa ne istenirse istensin üzerine yazılmaz.
        if (!hasLibrary(next.data)) {
          if (from === 'existing') throw new Error('There is no library in this folder any more.')
          if (from === 'earlier') {
            const earlier = earlierLibrary()
            if (!earlier) throw new Error('The earlier library is no longer there.')
            await copyLibrary(earlier, next.data)
          }
          if (from === 'backup') {
            const old = settings ? backupDirsOf(settings) : [join(userData, 'backups')]
            const backup = newestBackup([...(next.backups ? [next.backups] : []), ...old])
            if (!backup) throw new Error('No usable backup was found.')
            await libraryFromBackup(backup.dir, backup.name, next.data)
          }
        }
        use(next, true)
        void backUp()
        onReload()
      }),

    move: (path) =>
      alone(async () => {
        if (!library) throw new Error('Your writing is not open.')
        const from = settings?.data ?? userData
        const to = picked(path)
        if (isInside(to, from) && isInside(from, to)) throw new Error('Your writing is already in this folder.')
        if (!hasLibrary(to)) await copyLibrary(from, to)
        use({ data: to, backups: settings?.backups ?? null }, true)
        void backUp()
        onReload()
      }),

    setBackups: (path) =>
      alone(async () => {
        if (!library) throw new Error('Your writing is not open.')
        const data = settings?.data ?? userData
        const next: StorageSettings = { data, backups: path === null ? null : picked(path) }
        // Eski yedekler yerinde kalır, listede görünsünler diye yeni klasöre de kopyalanır.
        const [target] = backupDirsOf(next)
        for (const dir of library.backupDirs()) if (dir !== target) await copyFiles(dir, target!, isBackup)
        writeSettings(settingsFile, next)
        settings = next
        library.backupDirs = () => backupDirsOf(next)
        await backUp()
      }),

    retry() {
      if (library) return null
      open()
      if (state === 'missing') throw new Error('The folder is still not there.')
      if (state === 'broken') throw new Error(failure ?? 'Your writing could not be opened.')
      onReload()
      return null
    },

    reveal(what) {
      const dir = what === 'data' ? (settings?.data ?? userData) : library?.backupDirs()[0]
      if (!dir) throw new Error('Your writing is not open.')
      mkdirSync(dir, { recursive: true })
      void shell.openPath(dir)
      return null
    }
  }

  return { store, open, backUp, library: () => library, close: () => library?.db.close() }
}
