import { contextBridge, ipcRenderer } from 'electron'
import { methods, type Bridge } from '../shared/api'

const api = Object.fromEntries(
  Object.entries(methods).map(([store, names]) => [
    store,
    Object.fromEntries(
      names.map((name) => [name, (...args: unknown[]) => ipcRenderer.invoke(`${store}:${name}`, ...args)])
    )
  ])
)

const bridge = {
  ...api,
  onBeforeClose(flush) {
    ipcRenderer.removeAllListeners('app:before-close')
    ipcRenderer.on('app:before-close', async () => {
      try {
        await flush()
        ipcRenderer.send('app:flushed', null)
      } catch (error) {
        ipcRenderer.send('app:flushed', error instanceof Error ? error.message : String(error))
      }
    })
  }
} as Bridge

contextBridge.exposeInMainWorld('api', bridge)
