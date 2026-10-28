/**
 * Where an auth email or consent screen sends the browser back to — the machine
 * you're testing from in dev, the production URL everywhere else.
 */
export function buildRedirectUrl(path: string, prodUrl: string): string {
  if (
    import.meta.env.DEV &&
    typeof window !== 'undefined' &&
    window.location.hostname !== 'localhost'
  ) {
    return `http://${window.location.hostname}:5173${path}` // Keep 5173 equal to PORT in scripts/ios-dev.mjs and the dev server's port; change them together.
  }

  return prodUrl
}
