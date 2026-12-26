/** Adın gotik baş harfi. Gotik "I", "D" gibi okunduğu için yalnızca o harf serif yazılır. */
export function Initial({ title, className }: { title: string; className: string }) {
  const letter = [...title][0]?.toLocaleUpperCase('tr')
  return (
    <span className={className} data-plain={letter === 'I' || undefined} aria-hidden="true">
      {letter}
    </span>
  )
}
