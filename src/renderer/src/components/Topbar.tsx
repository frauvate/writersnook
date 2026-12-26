import { createContext, useContext, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

export const TopbarSlot = createContext<HTMLElement | null>(null)

/** Açık sayfanın araçlarını pencerenin üst çubuğuna yerleştirir. */
export function Topbar({ children }: { children: ReactNode }) {
  const slot = useContext(TopbarSlot)
  return slot && createPortal(children, slot)
}
