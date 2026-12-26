export type SaveState = { kind: 'saved' } | { kind: 'saving' } | { kind: 'error'; message: string }

/**
 * Son değişikliği en geç `delay` ms içinde kaydeder. Yazmaya devam etmek kaydı ertelemez.
 * Kayıtlar sırayla yapılır; başarısız olan değişiklik elde tutulur ve yeniden denenir.
 */
export class Autosave<T> {
  private pending: { value: T } | null = null
  private running: Promise<void> | null = null
  private timer: ReturnType<typeof setTimeout> | undefined

  constructor(
    private readonly save: (value: T) => Promise<void>,
    private readonly onState: (state: SaveState) => void,
    private readonly delay = 800,
    private readonly retryDelay = 4000
  ) {}

  change(value: T): void {
    this.pending = { value }
    this.onState({ kind: 'saving' })
    this.schedule(this.delay)
  }

  /** Bekleyen her şey kaydedilince çözülür, kaydedilemezse hata verir. */
  flush(): Promise<void> {
    clearTimeout(this.timer)
    this.timer = undefined
    this.running ??= this.drain().finally(() => {
      this.running = null
    })
    return this.running
  }

  private schedule(delay: number): void {
    this.timer ??= setTimeout(() => void this.flush().catch(() => undefined), delay)
  }

  private async drain(): Promise<void> {
    while (this.pending) {
      const current = this.pending
      this.pending = null
      try {
        await this.save(current.value)
      } catch (error) {
        this.pending ??= current
        this.onState({ kind: 'error', message: error instanceof Error ? error.message : String(error) })
        this.schedule(this.retryDelay)
        throw error
      }
    }
    this.onState({ kind: 'saved' })
  }
}

/** Açık sayfanın kayıtları: metin ve notlar. Ekran değiştiren ve pencereyi kapatan kod önce bunları bekler. */
const active = new Set<{ flush(): Promise<void> }>()

export function setActiveAutosave<T>(autosave: Autosave<T>): () => void {
  active.add(autosave)
  return () => void active.delete(autosave)
}

/** Biri kaydedilemese de öbürleri kaydedilir; hata sonra bildirilir. */
export async function flushActive(): Promise<void> {
  const results = await Promise.allSettled([...active].map((autosave) => autosave.flush()))
  for (const result of results) if (result.status === 'rejected') throw result.reason
}
