import fs from 'node:fs'
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const AUDIO_EXTENSIONS = new Set(['.mp3', '.ogg', '.wav', '.m4a'])

function scanMusicFolders(rootDir: string) {
  const musicDir = path.resolve(rootDir, 'public', 'music')
  const playlists: Record<string, Array<{ name: string; filename: string; url: string }>> = {}

  if (!fs.existsSync(musicDir)) {
    return playlists
  }

  const entries = fs.readdirSync(musicDir, { withFileTypes: true })
  const folders = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b))

  for (const folder of folders) {
    const folderPath = path.join(musicDir, folder)
    const files = fs
      .readdirSync(folderPath, { withFileTypes: true })
      .filter(
        (entry) =>
          entry.isFile() && AUDIO_EXTENSIONS.has(path.extname(entry.name).toLowerCase()),
      )
      .map((entry) => entry.name)
      .sort((a, b) => a.localeCompare(b))

    playlists[folder] = files.map((filename) => ({
      filename,
      name: path.basename(filename, path.extname(filename)).replace(/[_-]+/g, ' '),
      url: `/music/${encodeURIComponent(folder)}/${encodeURIComponent(filename)}`,
    }))
  }

  return playlists
}

function musicManifestPlugin(): Plugin {
  const virtualModuleId = 'virtual:music-manifest'
  const resolvedId = '\0' + virtualModuleId
  let rootDir = process.cwd()

  return {
    name: 'aether-music-manifest',
    configResolved(config) {
      rootDir = config.root
    },
    resolveId(id) {
      if (id === virtualModuleId) return resolvedId
      return null
    },
    load(id) {
      if (id !== resolvedId) return null
      const manifest = scanMusicFolders(rootDir)
      return `export const MUSIC_PLAYLISTS = ${JSON.stringify(manifest, null, 2)};\nexport default MUSIC_PLAYLISTS;\n`
    },
    configureServer(server) {
      const musicDir = path.resolve(rootDir, 'public', 'music')
      server.watcher.add(musicDir)
      const reloadManifest = (file: string) => {
        if (file.startsWith(musicDir)) {
          const mod = server.moduleGraph.getModuleById(resolvedId)
          if (mod) {
            server.moduleGraph.invalidateModule(mod)
          }
          server.ws.send({ type: 'full-reload' })
        }
      }
      server.watcher.on('add', reloadManifest)
      server.watcher.on('unlink', reloadManifest)
      server.watcher.on('addDir', reloadManifest)
      server.watcher.on('unlinkDir', reloadManifest)
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), musicManifestPlugin()],
})
