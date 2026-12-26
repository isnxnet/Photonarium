/** Hosted builds use Vite's base URL. The single-file release embeds the
 * identical locally rendered assets as data URLs at packaging time. */
declare const __BUNDLED_ASSETS__: Record<string, string> | undefined
export function imageURL(path: string) {
  if (typeof __BUNDLED_ASSETS__ !== 'undefined') return __BUNDLED_ASSETS__[path]
  return import.meta.env.BASE_URL + path
}
