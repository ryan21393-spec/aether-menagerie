import fs from 'node:fs'
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const AUDIO_EXTENSIONS = new Set(['.mp3', '.ogg', '.wav', '.m4a'])
const IMAGE_EXTENSIONS = new Set(['.png', '.webp', '.jpg', '.jpeg', '.svg'])

function scanMusicFolders(rootDir: string) {
  const musicDir = path.resolve(rootDir, 'public', 'music')
  const playlists: Record<string, Array<{ name: string; filename: string; url: string }>> = {}
  let fanfare: Array<{ name: string; filename: string; url: string }> = []

  if (!fs.existsSync(musicDir)) {
    return { playlists, fanfare }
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

    const mapped = files.map((filename) => ({
      filename,
      name: path.basename(filename, path.extname(filename)).replace(/[_-]+/g, ' '),
      url: `/music/${encodeURIComponent(folder)}/${encodeURIComponent(filename)}`,
    }))

    if (folder.toLowerCase() === 'fanfare') {
      fanfare = mapped
    } else {
      playlists[folder] = mapped
    }
  }

  return { playlists, fanfare }
}

function scanTilePacks(rootDir: string) {
  const packsDir = path.resolve(rootDir, 'public', 'tilepacks')
  const packs: Array<{
    id: string
    name: string
    description: string
    sprites: Record<string, string>
  }> = []

  if (!fs.existsSync(packsDir)) {
    return packs
  }

  const entries = fs.readdirSync(packsDir, { withFileTypes: true })
  const folders = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b))

  for (const folder of folders) {
    const folderPath = path.join(packsDir, folder)
    let name = folder.replace(/[_-]+/g, ' ')
    let description = `Custom sprite pack loaded from public/tilepacks/${folder}/`

    const manifestFile = path.join(folderPath, 'manifest.json')
    if (fs.existsSync(manifestFile)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(manifestFile, 'utf-8')) as {
          name?: string
          description?: string
        }
        if (parsed.name) name = parsed.name
        if (parsed.description) description = parsed.description
      } catch {
        // Ignore invalid manifest gracefully
      }
    }

    const sprites: Record<string, string> = {}
    const walk = (dir: string, relPrefix: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name)
        const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name
        if (entry.isDirectory()) {
          walk(full, rel)
        } else if (entry.isFile() && IMAGE_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
          const key = rel.replace(/\.[^.]+$/, '')
          const encodedRel = rel
            .split('/')
            .map((seg) => encodeURIComponent(seg))
            .join('/')
          sprites[key] = `/tilepacks/${encodeURIComponent(folder)}/${encodedRel}`
        }
      }
    }
    walk(folderPath, '')

    packs.push({ id: folder, name, description, sprites })
  }

  return packs
}

function assetManifestPlugin(): Plugin {
  const musicVirtualId = 'virtual:music-manifest'
  const musicResolvedId = '\0' + musicVirtualId
  const tilepackVirtualId = 'virtual:tilepacks-manifest'
  const tilepackResolvedId = '\0' + tilepackVirtualId
  let rootDir = process.cwd()

  return {
    name: 'aether-asset-manifests',
    configResolved(config) {
      rootDir = config.root
    },
    resolveId(id) {
      if (id === musicVirtualId) return musicResolvedId
      if (id === tilepackVirtualId) return tilepackResolvedId
      return null
    },
    load(id) {
      if (id === musicResolvedId) {
        const { playlists, fanfare } = scanMusicFolders(rootDir)
        return `export const MUSIC_PLAYLISTS = ${JSON.stringify(playlists, null, 2)};\nexport const FANFARE_TRACKS = ${JSON.stringify(fanfare, null, 2)};\nexport default MUSIC_PLAYLISTS;\n`
      }
      if (id === tilepackResolvedId) {
        const packs = scanTilePacks(rootDir)
        return `export const TILE_PACKS = ${JSON.stringify(packs, null, 2)};\nexport default TILE_PACKS;\n`
      }
      return null
    },
    configureServer(server) {
      const musicDir = path.resolve(rootDir, 'public', 'music')
      const packsDir = path.resolve(rootDir, 'public', 'tilepacks')
      server.watcher.add(musicDir)
      server.watcher.add(packsDir)
      const reload = (file: string) => {
        if (file.startsWith(musicDir)) {
          const mod = server.moduleGraph.getModuleById(musicResolvedId)
          if (mod) server.moduleGraph.invalidateModule(mod)
          server.ws.send({ type: 'full-reload' })
        } else if (file.startsWith(packsDir)) {
          const mod = server.moduleGraph.getModuleById(tilepackResolvedId)
          if (mod) server.moduleGraph.invalidateModule(mod)
          server.ws.send({ type: 'full-reload' })
        }
      }
      server.watcher.on('add', reload)
      server.watcher.on('unlink', reload)
      server.watcher.on('addDir', reload)
      server.watcher.on('unlinkDir', reload)
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), assetManifestPlugin()],
})
