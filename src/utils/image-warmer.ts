export type ImageWarmer = {
  warm(paths: readonly string[]): void
}

export function createImageWarmer(): ImageWarmer {
  const warmed = new Map<string, HTMLImageElement>()

  function warmOne(path: string) {
    if (warmed.has(path)) return

    const img = new Image()

    img.src = path
    warmed.set(path, img)
    img.decode().catch(() => {})
  }

  function warm(paths: readonly string[]) {
    paths.forEach(warmOne)
  }

  return { warm }
}
