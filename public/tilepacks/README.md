# Custom Tile & Resource Packs (`public/tilepacks/`)

Drop any custom sprite pack into its own subfolder here, for example:
`public/tilepacks/victorian-sdxl/`

The game automatically discovers every subfolder in `public/tilepacks/` at dev-reload or build time and adds it to the **Settings → Graphics / Tile Pack** dropdown.

**Partial Packs Supported:** If any image is missing from your pack, the canvas seamlessly falls back to the built-in procedural Victorian steampunk renderer for that specific item.

## Optional `manifest.json`
Place a `manifest.json` inside your pack folder to customize its display name and description (see `example-manifest.json`).

## Expected Filenames & Recommended Dimensions (PNG or WebP with transparent background)

### Terrain Tiles (`256×128` isometric diamonds)
- `tiles/grass.png`
- `tiles/path.png`
- `tiles/dock.png`
- `tiles/gate.png`

### Enclosure Structures (`256×192` isometric overlays)
- `enclosures/sanctuary.png`
- `enclosures/research.png`
- `enclosures/supermax.png`

### Park Buildings (`256×224`)
- `structures/arena.png` (Training Arena)
- `structures/amphitheater.png` (Show Amphitheater)
- `structures/airship.png` (HMS Brasswind, `192×128`)

### Flora / Plants (`128×128`, optional `_Sapling`, `_Young`, `_Mature`, `_Ancient` suffixes)
- `flora/grass_tuft.png`
- `flora/berry_bush.png`
- `flora/broadleaf_tree.png`
- `flora/conifer_pine.png`
- `flora/water_fern.png`
- `flora/crystal_reed.png`
- `flora/glow_fungi.png`
- `flora/blight_thorn.png`

### Interactive Props (`96×96`)
- `props/food_trough.png`
- `props/water_basin.png`
- `props/shelter.png`

### Creatures (`128×128`, supports optional stage/health suffixes e.g. `creatures/<speciesId>_Adult.png` or `creatures/<speciesId>_Thriving.png`)
- `creatures/<speciesId>.png` (e.g. `creatures/brass_fawn.png`, `creatures/wisp_moth.png`, `creatures/sky_pegasus.png`, `creatures/cinder_wyrm.png`, `creatures/dracopegasus.png`, `creatures/clockwork_hound.png`)
