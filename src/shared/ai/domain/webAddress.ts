/** The address when it is an http or https one. `URL.parse` is missing on Safari before 18, so this catches the constructor's throw. */
export function webAddress(text: string): URL | undefined {
  try {
    const address = new URL(text)
    return address.protocol === 'https:' || address.protocol === 'http:' ? address : undefined
  } catch {
    return undefined
  }
}

/** The host and path of a web address without a trailing slash, so `https://x.example/q/` and `https://x.example/q` name one page. */
export function webPageOf(address: URL): string {
  return `${address.host}${address.pathname.replace(/\/+$/, '')}`
}
