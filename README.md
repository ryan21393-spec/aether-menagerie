# Aether Menagerie

An arcanepunk mythical creature zoo-to-prison management simulation prototype built with React, TypeScript, Vite, Tailwind CSS, and an HTML5 Canvas 2.5D isometric renderer.

## Features
- **UE 5.8-Ready Data Tables** (`src/data/`): Standalone `species.json`, `fusionRecipes.json`, and `enclosureUpgrades.json` formatted with `Name` RowKeys for direct `UDataTable` import, plus an in-app JSON export modal.
- **2.5D Isometric Canvas Renderer**: Dynamic habitat maturation (`Sapling` → `Young` → `Mature` → `Ancient`), roaming animated creature tokens with pulsing red agitation rings, wandering Victorian visitors (who flee during breaches), and an animated `HMS Brasswind` expedition airship.
- **Core Gameplay Loop**:
  - Build Sanctuary, Research, and Supermax enclosures plus cobblestone walkways.
  - Habitat maturation over in-game days boosted by upgrades and Soil Cores.
  - Creature agitation, containment drain, and Breach / Supermax Lockdown events.
  - DQM-style Synthesis Lab with order-independent recipes, rank-up fallback, and hybrid traits.
  - Dual Economy: Sanctuary Guest Tickets (`Appeal - Dread`) vs. Supermax Admiralty Defense Contracts & Research Grants at 100% containment.
  - Timed Airship Expeditions & `localStorage` persistence with Reset Park.

## Local Development
```bash
npm install
npm run dev
```

## Deploy to Render
This repository includes [`render.yaml`](./render.yaml) for one-click Render Blueprint deployment, or connect it as a Render **Static Site** with:
- **Build Command:** `npm install && npm run build`
- **Publish Directory:** `dist`
