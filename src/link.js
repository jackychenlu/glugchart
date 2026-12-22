// The whole text fits in the part of a link after #, which browsers never send to a server.
const MARK = 'g1-'

export function toHash(text) {
  let bytes = ''
  for (const b of new TextEncoder().encode(text)) bytes += String.fromCharCode(b)
  return MARK + btoa(bytes).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

export function fromHash(hash) {
  const code = hash.replace(/^#/, '')
  if (!code.startsWith(MARK)) return null
  try {
    const bytes = atob(code.slice(MARK.length).replaceAll('-', '+').replaceAll('_', '/'))
    return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bytes, (c) => c.charCodeAt(0)))
  } catch {
    return null
  }
}
