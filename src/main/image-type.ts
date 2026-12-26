/** Türü uzantıdan değil dosyanın ilk baytlarından anlar. */
export function imageType(bytes: Buffer): 'jpg' | 'png' | 'webp' | 'gif' | null {
  const ascii = bytes.toString('latin1', 0, 12)
  if (ascii.startsWith('\xff\xd8\xff')) return 'jpg'
  if (ascii.startsWith('\x89PNG\r\n\x1a\n')) return 'png'
  if (ascii.startsWith('GIF8')) return 'gif'
  if (ascii.startsWith('RIFF') && ascii.endsWith('WEBP')) return 'webp'
  return null
}

export const isImageName = (name: string): boolean => /^[0-9a-f-]{36}\.(jpg|png|webp|gif)$/.test(name)
