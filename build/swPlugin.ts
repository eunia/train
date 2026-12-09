import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import type { Plugin } from 'vite'

/** Every file under dir, as /-rooted URL paths. */
function listFiles(dir: string, root = dir): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    return statSync(full).isDirectory() ? listFiles(full, root) : ['/' + relative(root, full).split('\\').join('/')]
  })
}

/**
 * Emits /sw.js from build/sw-template.js with the list of built files to
 * precache and a version derived from their contents.
 */
export function serviceWorker(): Plugin {
  let publicDir = ''
  return {
    name: 'train-service-worker',
    apply: 'build',
    configResolved(config) {
      publicDir = config.publicDir
    },
    generateBundle(_options, bundle) {
      const hash = createHash('sha256')
      const urls = new Set<string>(['/'])
      for (const file of Object.values(bundle)) {
        if (file.fileName.endsWith('.map')) continue
        urls.add(file.fileName === 'index.html' ? '/' : `/${file.fileName}`)
        hash.update(file.fileName)
        hash.update(file.type === 'chunk' ? file.code : file.source)
      }
      for (const url of listFiles(publicDir)) {
        urls.add(url)
        hash.update(url)
        hash.update(readFileSync(join(publicDir, url)))
      }
      const template = readFileSync(new URL('./sw-template.js', import.meta.url), 'utf8')
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: template
          .replace("'train-__VERSION__'", JSON.stringify('train-' + hash.digest('hex').slice(0, 12)))
          .replace('const PRECACHE = __PRECACHE__', 'const PRECACHE = ' + JSON.stringify([...urls].sort(), null, 2)),
      })
    },
  }
}
