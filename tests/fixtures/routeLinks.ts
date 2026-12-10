import type { LocationQuery, RouteLocationRaw } from 'vue-router'

/** A link's path, or a failure when it names none. */
export function pathOf(link: RouteLocationRaw): string {
  if (typeof link === 'string' || !('path' in link) || link.path === undefined) throw new Error(`The link names no path: ${JSON.stringify(link)}`)
  return link.path
}

/** A link's query as the page reads it back from its address, where every value is text. */
export function queryOf(link: RouteLocationRaw): LocationQuery {
  if (typeof link === 'string' || !('query' in link) || link.query === undefined) throw new Error('The link names no query.')
  return Object.fromEntries(Object.entries(link.query).map(([key, value]) => [key, Array.isArray(value) ? value.map((each) => (each === null ? null : String(each))) : String(value)]))
}
