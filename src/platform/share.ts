import { Capacitor, registerPlugin } from '@capacitor/core'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { downloadTextFile } from '@/utils/download'

export type ShareOutcome = 'shared' | 'dismissed'

type ShareRect = { x: number; y: number; width: number; height: number }

type FileSharePlugin = {
  share(options: { url: string; rect?: ShareRect }): Promise<{ completed: boolean }>
}

const FileShare = registerPlugin<FileSharePlugin>('FileShare')

function shareFileWeb(filename: string, content: string, mime: string): Promise<ShareOutcome> {
  downloadTextFile(filename, content, mime)
  return Promise.resolve('shared') // A browser download can't report a dismissal, so always resolve 'shared' and let the caller's success toast show.
}

async function shareFileApp(
  filename: string,
  content: string,
  _mime: string,
  anchor: Element | null
): Promise<ShareOutcome> {
  const { uri } = await Filesystem.writeFile({
    path: filename,
    data: content,
    directory: Directory.Cache,
    encoding: Encoding.UTF8
  })

  const box = anchor?.getBoundingClientRect()
  // Give the iPad popover this rect to point at; without one it has nothing to anchor to.
  const rect = box ? { x: box.x, y: box.y, width: box.width, height: box.height } : undefined
  const { completed } = await FileShare.share({ url: uri, rect })

  return completed ? 'shared' : 'dismissed'
}

export const shareFile: (
  filename: string,
  content: string,
  mime: string,
  anchor: Element | null
) => Promise<ShareOutcome> = Capacitor.isNativePlatform() ? shareFileApp : shareFileWeb
