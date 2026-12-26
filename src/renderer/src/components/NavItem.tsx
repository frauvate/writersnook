import { useEffect, useRef, type ReactNode } from 'react'

interface Props {
  current: boolean
  onClick: () => void
  className?: string
  children: ReactNode
}

export function NavItem({ current, onClick, className = '', children }: Props) {
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (current) ref.current?.scrollIntoView({ block: 'nearest' })
  }, [current])
  return (
    <button ref={ref} className={`nav-item ${className}`} aria-current={current ? 'page' : undefined} onClick={onClick}>
      {children}
    </button>
  )
}
