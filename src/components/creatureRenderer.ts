import {
  getSpeciesById,
  HOLIDAY_DECORATIONS_TABLE,
  HOLIDAY_SKINS_TABLE,
  MAGIC_INFUSIONS_TABLE,
  type HealthTier,
  type LifeStage,
  type MorphProfile,
  type SpeciesRow,
  type WeatherId,
} from '../data'
import { computeCreatureStats, type OwnedCreature } from '../sim'
import { tilePackCache } from '../systems/tilePackManager'
import { drawWispFloatingFlame } from './floraRenderer'

export interface RenderCreatureOptions {
  ctx: CanvasRenderingContext2D
  x: number
  y: number
  z: number
  timeSec: number
  phase: number
  creature?: OwnedCreature
  species: SpeciesRow
  lifeStage?: LifeStage
  dorsalSpikeLevel?: number
  healthTier: HealthTier
  agitated: boolean
  isBreached?: boolean
  christmasEnabled?: boolean
  tilePackId?: string
  showZoomBadge?: boolean
}

/**
 * Shared procedural + custom tilepack creature renderer used across:
 * - Main 2.5D Isometric Park Canvas
 * - Dev Creature Editor Live Preview
 * - Rival Video Broadcast Mini-Canvas
 *
 * Implements:
 * - Custom Tile Pack sprite lookup with stage/health hooks & seamless procedural fallback (3.4)
 * - Floating flame Lantern Wisp (2.1)
 * - Health visual tiers: Normal, Healthy (richer hue + sparkles), Thriving (radiant aura + joyful hop/motes) (3.9)
 * - Aging morphs by creature type: Dorsal Spikes on Dragon/Armored, expanding Wings on Pegasus/Avian,
 *   Fins on Aquatic/Abyssal, Mane/Antlers on Beast, Orbiting Runes on Arcane/Wisp, Clockwork Cogs on Automatons (3.14, 3.16)
 * - Pegasus × Dragon Dracopegasus & procedural Cross-Species Chimera blended features (3.21, 3.22)
 * - Magic Infusion elemental auras & Genetic Splice scale/carapace cues (3.13)
 * - Holiday Skins & festive Santa hats (3.6, 3.12)
 */
export function drawProceduralCreature(opts: RenderCreatureOptions) {
  const {
    ctx,
    x,
    y,
    z,
    timeSec,
    phase,
    creature,
    species,
    healthTier,
    agitated,
    isBreached = false,
    christmasEnabled = false,
    tilePackId = 'procedural',
    showZoomBadge = false,
  } = opts

  const stats = creature ? computeCreatureStats(creature) : null
  const stage: LifeStage = opts.lifeStage ?? stats?.lifeStage ?? 'Adult'
  const spikeLevel =
    opts.dorsalSpikeLevel ??
    stats?.dorsalSpikeLevel ??
    (species.morphProfile === 'armored_draconic' || species.morphProfile === 'pegasus_dragon_chimera'
      ? stage === 'Juvenile'
        ? 0
        : stage === 'Adolescent'
          ? 1
          : stage === 'Adult'
            ? 2
            : 3
      : 0)
  const scale = (stats?.scaleFactor ?? (stage === 'Juvenile' ? 0.78 : stage === 'Elder' ? 1.18 : 1.0)) * z
  const wingScale = (stats?.wingScale ?? 1.0) * scale
  const isWisp = species.id === 'wisp_moth'
  const isAutomaton = Boolean(species.isAutomaton || species.morphProfile === 'automaton_chassis')
  const isChimera = Boolean(creature?.chimera || species.isSignatureChimera)
  const secondaryMorph: MorphProfile | null = creature?.chimera?.secondaryMorphProfile ?? null

  const magicInfusion = creature?.magicInfusionId
    ? MAGIC_INFUSIONS_TABLE.find((m) => m.id === creature.magicInfusionId) ?? null
    : null
  const holidaySkin = creature?.holidaySkinId
    ? HOLIDAY_SKINS_TABLE.find((s) => s.id === creature.holidaySkinId) ?? null
    : null

  // Thriving joyful hop flourish
  const thrivingHop =
    healthTier === 'Thriving' && !agitated
      ? Math.abs(Math.sin(timeSec * 4.5 + phase)) * 4.5 * z
      : 0
  const drawY = y - thrivingHop

  ctx.save()

  // 1. Thriving / Healthy / Magic Infusion / Holiday Aura beneath creature
  if (healthTier === 'Thriving' && !agitated) {
    const pulse = 0.82 + 0.18 * Math.sin(timeSec * 3.8 + phase)
    const auraR = 26 * scale * pulse
    const grad = ctx.createRadialGradient(x, drawY - 4 * scale, 2, x, drawY - 4 * scale, auraR)
    grad.addColorStop(0, 'rgba(74, 222, 128, 0.42)')
    grad.addColorStop(0.55, 'rgba(250, 204, 21, 0.22)')
    grad.addColorStop(1, 'rgba(250, 204, 21, 0)')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(x, drawY - 4 * scale, auraR, 0, Math.PI * 2)
    ctx.fill()
  } else if (healthTier === 'Healthy' && !agitated) {
    const grad = ctx.createRadialGradient(x, drawY - 4 * scale, 1, x, drawY - 4 * scale, 18 * scale)
    grad.addColorStop(0, 'rgba(52, 211, 153, 0.24)')
    grad.addColorStop(1, 'rgba(52, 211, 153, 0)')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(x, drawY - 4 * scale, 18 * scale, 0, Math.PI * 2)
    ctx.fill()
  }

  if (magicInfusion) {
    const mGrad = ctx.createRadialGradient(x, drawY - 6 * scale, 2, x, drawY - 6 * scale, 24 * scale)
    mGrad.addColorStop(0, `${magicInfusion.auraColor}66`)
    mGrad.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = mGrad
    ctx.beginPath()
    ctx.arc(x, drawY - 6 * scale, 24 * scale, 0, Math.PI * 2)
    ctx.fill()
  }

  if (holidaySkin?.visualTag === 'peppermint_aura') {
    ctx.strokeStyle = 'rgba(251, 113, 133, 0.72)'
    ctx.setLineDash([4 * scale, 4 * scale])
    ctx.lineWidth = 1.8 * scale
    ctx.beginPath()
    ctx.arc(x, drawY - 6 * scale, 18 * scale, timeSec * 1.5, timeSec * 1.5 + Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])
  }

  // 2. Check custom Tile Pack sprite first (3.4) with stage/health hooks!
  const spriteKeyBase = species.spriteKey ?? species.id
  const customImg = tilePackCache.getSprite(tilePackId, [
    `creatures/${spriteKeyBase}_${stage}`,
    `creatures/${spriteKeyBase}_${healthTier}`,
    `creatures/${spriteKeyBase}`,
  ])

  if (customImg) {
    const sprW = 34 * scale
    const sprH = 34 * scale
    ctx.drawImage(customImg, x - sprW * 0.5, drawY - sprH * 0.78, sprW, sprH)
  } else if (isWisp) {
    // Lantern Wisp custom procedural floating flame (2.1) + Elder rune rings (3.14)
    drawWispFloatingFlame(
      ctx,
      x,
      drawY - 3 * scale,
      scale,
      timeSec,
      phase,
      agitated,
    )
    if (stage === 'Adult' || stage === 'Elder') {
      ctx.strokeStyle =
        holidaySkin?.visualTag === 'frostfire_coat'
          ? 'rgba(186, 230, 253, 0.8)'
          : 'rgba(56, 242, 230, 0.65)'
      ctx.lineWidth = 1.3 * scale
      ctx.beginPath()
      ctx.ellipse(
        x,
        drawY - 10 * scale,
        (stage === 'Elder' ? 17 : 13) * scale,
        5.5 * scale,
        Math.sin(timeSec * 1.4 + phase) * 0.35,
        0,
        Math.PI * 2,
      )
      ctx.stroke()
    }
  } else {
    // 3. Type-Driven Morph Attachments behind body (Wings, Dorsal Spikes, Fins, Cogs)
    const accent = magicInfusion?.auraColor ?? species.accentColor
    const secondaryAccent = creature?.chimera?.blendColor ?? accent

    // Wings (Pegasus, Avian, Dragon, Dracopegasus, or Winged Chimera)
    if (
      species.morphProfile === 'avian_winged' ||
      species.morphProfile === 'pegasus_dragon_chimera' ||
      species.family === 'Dragon' ||
      secondaryMorph === 'avian_winged'
    ) {
      const flap = Math.sin(timeSec * (healthTier === 'Thriving' ? 9.5 : 6.2) + phase) * 0.32
      const isFeathered =
        species.morphProfile === 'avian_winged' || species.morphProfile === 'pegasus_dragon_chimera'
      for (const side of [-1, 1]) {
        ctx.save()
        ctx.translate(x + side * 8 * scale, drawY - 10 * scale)
        ctx.rotate(side * (-0.35 + flap))
        ctx.fillStyle =
          species.morphProfile === 'pegasus_dragon_chimera'
            ? side === -1
              ? '#e0f2fe'
              : '#b91c1c'
            : isFeathered
              ? '#e0f2fe'
              : '#7f1d1d'
        ctx.strokeStyle = accent
        ctx.lineWidth = 1.2 * scale
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.quadraticCurveTo(side * 12 * wingScale, -10 * wingScale, side * 19 * wingScale, -2 * wingScale)
        ctx.quadraticCurveTo(side * 12 * wingScale, 5 * wingScale, 0, 4 * wingScale)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
        ctx.restore()
      }
    }

    // Aquatic / Abyssal Fins & Frills
    if (
      species.morphProfile === 'aquatic_amphibious' ||
      secondaryMorph === 'aquatic_amphibious'
    ) {
      const finSpread = (stage === 'Elder' ? 16 : stage === 'Adult' ? 13 : 10) * scale
      ctx.fillStyle = `${secondaryAccent}88`
      for (const side of [-1, 1]) {
        ctx.beginPath()
        ctx.moveTo(x + side * 9 * scale, drawY - 9 * scale)
        ctx.lineTo(x + side * (9 * scale + finSpread * 0.5), drawY - 15 * scale)
        ctx.lineTo(x + side * (9 * scale + finSpread * 0.35), drawY - 2 * scale)
        ctx.closePath()
        ctx.fill()
      }
    }

    // Automaton Spinning Brass Cogs & Steam Conduits (3.16)
    if (isAutomaton || secondaryMorph === 'automaton_chassis') {
      const cogX = x - 11 * scale
      const cogY = drawY - 12 * scale
      ctx.save()
      ctx.translate(cogX, cogY)
      ctx.rotate(timeSec * 2.5 + phase)
      ctx.strokeStyle = '#fbbf24'
      ctx.lineWidth = 1.8 * scale
      ctx.beginPath()
      ctx.arc(0, 0, 5.2 * scale, 0, Math.PI * 2)
      ctx.stroke()
      for (let t = 0; t < 6; t++) {
        const a = (t / 6) * Math.PI * 2
        ctx.beginPath()
        ctx.moveTo(Math.cos(a) * 4.5 * scale, Math.sin(a) * 4.5 * scale)
        ctx.lineTo(Math.cos(a) * 7.2 * scale, Math.sin(a) * 7.2 * scale)
        ctx.stroke()
      }
      ctx.restore()
    }

    // Dorsal Spikes along the back for Dragons, Armored/Supermax, Automatons, and Dracopegasus (3.14, 3.22)
    if (spikeLevel > 0) {
      const spikeCount = spikeLevel === 1 ? 3 : spikeLevel === 2 ? 4 : 5
      const spikeH = (3.5 + spikeLevel * 2.4) * scale
      ctx.fillStyle =
        stage === 'Elder'
          ? '#fde047'
          : species.family === 'Dragon' || species.morphProfile === 'pegasus_dragon_chimera'
            ? '#fb923c'
            : '#d4a34b'
      ctx.strokeStyle = '#1c1917'
      ctx.lineWidth = 0.9 * scale
      for (let i = 0; i < spikeCount; i++) {
        const angle = -Math.PI * 0.82 + (i / Math.max(1, spikeCount - 1)) * (Math.PI * 0.64)
        const bx = x + Math.cos(angle) * 11 * scale
        const by = drawY - 7 * scale + Math.sin(angle) * 11 * scale
        const tx = x + Math.cos(angle) * (11 * scale + spikeH)
        const ty = drawY - 7 * scale + Math.sin(angle) * (11 * scale + spikeH)
        ctx.beginPath()
        ctx.moveTo(bx - Math.sin(angle) * 2.3 * scale, by + Math.cos(angle) * 2.3 * scale)
        ctx.lineTo(tx, ty)
        ctx.lineTo(bx + Math.sin(angle) * 2.3 * scale, by - Math.cos(angle) * 2.3 * scale)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
      }
    }

    // 4. Medallion / Body Disc
    const tokenR = 13 * scale
    const halo = ctx.createRadialGradient(
      x,
      drawY - 7 * scale,
      2,
      x,
      drawY - 7 * scale,
      tokenR * 1.65,
    )
    halo.addColorStop(0, agitated ? 'rgba(239,68,68,0.55)' : `${accent}66`)
    halo.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = halo
    ctx.beginPath()
    ctx.arc(x, drawY - 7 * scale, tokenR * 1.65, 0, Math.PI * 2)
    ctx.fill()

    // Body base fill (dual gradient for Chimeras!)
    if (isChimera) {
      const chimGrad = ctx.createLinearGradient(x - tokenR, drawY - 7 * scale, x + tokenR, drawY - 7 * scale)
      chimGrad.addColorStop(0, species.bodyColor ?? '#1e293b')
      chimGrad.addColorStop(1, secondaryAccent)
      ctx.fillStyle = chimGrad
    } else if (isAutomaton) {
      const autoGrad = ctx.createLinearGradient(x, drawY - 20 * scale, x, drawY + 6 * scale)
      autoGrad.addColorStop(0, '#926626')
      autoGrad.addColorStop(1, '#29221a')
      ctx.fillStyle = autoGrad
    } else {
      ctx.fillStyle = isBreached ? '#450a0a' : healthTier === 'Degraded' ? '#27272a' : '#141a22'
    }

    ctx.beginPath()
    ctx.arc(x, drawY - 7 * scale, tokenR, 0, Math.PI * 2)
    ctx.fill()

    // Rim stroke (heavier brass/gold for Plating splice or Elder stage)
    const hasPlating = creature?.geneticSpliceIds?.includes('scale_plating')
    ctx.strokeStyle = agitated
      ? '#ef4444'
      : holidaySkin?.visualTag === 'tinsel_plating'
        ? '#fde047'
        : accent
    ctx.lineWidth = (hasPlating || stage === 'Elder' ? 2.8 : 2.1) * scale
    ctx.stroke()

    // Crisp species icon inside disc
    ctx.font = `${Math.round(15 * scale)}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(species.icon, x, drawY - 6.2 * scale)
    ctx.textBaseline = 'alphabetic'
  }

  // 5. Healthy / Thriving sparkle motes (3.9)
  if ((healthTier === 'Healthy' || healthTier === 'Thriving') && !agitated) {
    const moteCount = healthTier === 'Thriving' ? 4 : 2
    for (let i = 0; i < moteCount; i++) {
      const p = (timeSec * 0.85 + i * (1 / moteCount) + phase) % 1
      const mx = x + Math.cos(timeSec * 2.5 + i * 2.2) * 14 * scale
      const my = drawY - 6 * scale - p * 18 * scale
      ctx.fillStyle =
        healthTier === 'Thriving'
          ? `rgba(253, 224, 71, ${Math.sin(p * Math.PI)})`
          : `rgba(110, 231, 183, ${Math.sin(p * Math.PI) * 0.85})`
      ctx.beginPath()
      ctx.arc(mx, my, 1.8 * scale, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // 6. Festive Holiday Hat / Antlers / Garland (3.6 & 3.12)
  const drawSantaHat = holidaySkin?.visualTag === 'santa_hat' || christmasEnabled
  if (drawSantaHat) {
    const hx = x
    const hy = drawY - (isWisp ? 23 : 19) * scale
    ctx.fillStyle = '#dc2626'
    ctx.beginPath()
    ctx.moveTo(hx - 6.5 * scale, hy + 2 * scale)
    ctx.lineTo(hx + 1.5 * scale, hy - 8 * scale)
    ctx.lineTo(hx + 7 * scale, hy + 2 * scale)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#f8fafc'
    ctx.fillRect(hx - 7.2 * scale, hy + 0.8 * scale, 14.4 * scale, 2.8 * scale)
    ctx.beginPath()
    ctx.arc(hx + 2.2 * scale, hy - 8.2 * scale, 2.2 * scale, 0, Math.PI * 2)
    ctx.fill()
  }

  if (holidaySkin?.visualTag === 'garland_collar') {
    ctx.strokeStyle = '#16a34a'
    ctx.lineWidth = 2.5 * scale
    ctx.beginPath()
    ctx.arc(x, drawY - 2 * scale, 10 * scale, 0.2, Math.PI - 0.2)
    ctx.stroke()
    ctx.fillStyle = '#ef4444'
    ctx.beginPath()
    ctx.arc(x, drawY + 7.5 * scale, 1.8 * scale, 0, Math.PI * 2)
    ctx.fill()
  }

  // 7. Zoomed-in Thriving / Stage badge
  if (showZoomBadge && healthTier === 'Thriving' && !agitated) {
    ctx.fillStyle = 'rgba(6, 78, 59, 0.88)'
    ctx.strokeStyle = '#4ade80'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.roundRect(x - 22 * z, drawY + 9 * z, 44 * z, 11 * z, 4 * z)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#dcfce7'
    ctx.font = `700 ${Math.max(7, Math.round(7.5 * z))}px Inter, sans-serif`
    ctx.textAlign = 'center'
    ctx.fillText('THRIVING', x, drawY + 17 * z)
  }

  ctx.restore()
}

// --- Park Special Structures: Training Arena & Show Amphitheater (3.3, 3.5) ---

export function drawTrainingArena(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  tw: number,
  th: number,
  z: number,
  timeSec: number,
  christmasEnabled: boolean,
  tilePackId: string,
) {
  const custom = tilePackCache.getSprite(tilePackId, ['structures/arena'])
  if (custom) {
    ctx.drawImage(custom, sx - tw * 0.5, sy - th * 0.35, tw, th * 1.45)
    return
  }

  const cx = sx
  const cy = sy + th * 0.5
  ctx.save()

  // Outer brass-and-iron octagonal ring
  ctx.fillStyle = '#29221c'
  ctx.strokeStyle = '#d4a34b'
  ctx.lineWidth = 2.4 * z
  ctx.beginPath()
  ctx.ellipse(cx, cy, tw * 0.42, th * 0.42, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()

  // Sand combat pit floor
  const sandGrad = ctx.createRadialGradient(cx, cy, 4 * z, cx, cy, tw * 0.33)
  sandGrad.addColorStop(0, '#9c7d52')
  sandGrad.addColorStop(1, '#5e472b')
  ctx.fillStyle = sandGrad
  ctx.beginPath()
  ctx.ellipse(cx, cy, tw * 0.32, th * 0.31, 0, 0, Math.PI * 2)
  ctx.fill()

  // Center clash crest
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)'
  ctx.lineWidth = 1.4 * z
  ctx.beginPath()
  ctx.ellipse(cx, cy, tw * 0.14, th * 0.14, 0, 0, Math.PI * 2)
  ctx.stroke()

  // Raised spectator rails & corner braziers
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.25
    const px = cx + Math.cos(a) * tw * 0.41
    const py = cy + Math.sin(a) * th * 0.41
    ctx.strokeStyle = '#b68737'
    ctx.lineWidth = 2 * z
    ctx.beginPath()
    ctx.moveTo(px, py)
    ctx.lineTo(px, py - 12 * z)
    ctx.stroke()

    const flame = 0.7 + 0.3 * Math.sin(timeSec * 8 + i)
    ctx.fillStyle = christmasEnabled
      ? i % 2 === 0
        ? '#ef4444'
        : '#22c55e'
      : `rgba(251, 146, 60, ${flame})`
    ctx.beginPath()
    ctx.arc(px, py - 13 * z, 2.8 * z, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.fillStyle = '#fde68a'
  ctx.font = `700 ${Math.max(8, Math.round(9 * z))}px Cinzel, serif`
  ctx.textAlign = 'center'
  ctx.fillText('ARENA', cx, sy + 5 * z)
  ctx.restore()
}

export function drawShowAmphitheater(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  tw: number,
  th: number,
  z: number,
  timeSec: number,
  christmasEnabled: boolean,
  tilePackId: string,
  activeShow: { creatureId: string; remainingSec: number; isIncident: boolean } | null,
  starSpecies?: SpeciesRow | null,
) {
  const custom = tilePackCache.getSprite(tilePackId, ['structures/amphitheater'])
  if (custom) {
    ctx.drawImage(custom, sx - tw * 0.5, sy - th * 0.35, tw, th * 1.45)
    return
  }

  const cx = sx
  const cy = sy + th * 0.52
  ctx.save()

  // Tiered stone-and-brass stadium seating rings
  const tiers: Array<[number, string]> = [
    [0.45, '#334155'],
    [0.39, '#475569'],
    [0.33, '#1e293b'],
  ]
  for (const [ratio, col] of tiers) {
    ctx.fillStyle = col
    ctx.strokeStyle = '#c99a44'
    ctx.lineWidth = 1.4 * z
    ctx.beginPath()
    ctx.ellipse(cx, cy - (0.45 - ratio) * 28 * z, tw * ratio, th * ratio, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
  }

  // Central SeaWorld-style water & brass stage basin
  const poolGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, tw * 0.25)
  poolGrad.addColorStop(0, '#67e8f9')
  poolGrad.addColorStop(0.65, '#0284c7')
  poolGrad.addColorStop(1, '#0c4a6e')
  ctx.fillStyle = poolGrad
  ctx.beginPath()
  ctx.ellipse(cx, cy, tw * 0.25, th * 0.24, 0, 0, Math.PI * 2)
  ctx.fill()

  // Sweeping spotlights & live performance animation!
  if (activeShow) {
    const beam = Math.sin(timeSec * 3.5) * 18 * z
    ctx.fillStyle = activeShow.isIncident ? 'rgba(239, 68, 68, 0.22)' : 'rgba(253, 224, 71, 0.22)'
    ctx.beginPath()
    ctx.moveTo(cx - 26 * z, cy - 36 * z)
    ctx.lineTo(cx + beam - 10 * z, cy + 4 * z)
    ctx.lineTo(cx + beam + 12 * z, cy + 4 * z)
    ctx.closePath()
    ctx.fill()

    // Cheering crowd dots in the tiered seating
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      const jump = Math.abs(Math.sin(timeSec * 9 + i)) * 2.5 * z
      const gx = cx + Math.cos(a) * tw * 0.36
      const gy = cy + Math.sin(a) * th * 0.35 - jump
      ctx.fillStyle = i % 3 === 0 ? '#fde047' : i % 3 === 1 ? '#38bdf8' : '#fb7185'
      ctx.beginPath()
      ctx.arc(gx, gy, 2.2 * z, 0, Math.PI * 2)
      ctx.fill()
    }

    // Performing creature leaping & spinning in the basin
    if (starSpecies) {
      const leapY = Math.abs(Math.sin(timeSec * 5)) * 18 * z
      const spinX = Math.cos(timeSec * 4) * 12 * z
      ctx.font = `${Math.round(18 * z)}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`
      ctx.textAlign = 'center'
      ctx.fillText(starSpecies.icon, cx + spinX, cy - 4 * z - leapY)

      // Floating coin / sparkle popups
      const p = (timeSec * 1.4) % 1
      ctx.fillStyle = `rgba(253, 224, 71, ${1 - p})`
      ctx.font = `700 ${Math.round(10 * z)}px JetBrains Mono, monospace`
      ctx.fillText(activeShow.isIncident ? 'PANIC!' : '+$$$', cx, cy - 22 * z - p * 16 * z)
    }
  }

  // Festive string lights around amphitheater rim when Christmas enabled
  if (christmasEnabled) {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2
      const lx = cx + Math.cos(a) * tw * 0.44
      const ly = cy + Math.sin(a) * th * 0.44
      ctx.fillStyle = i % 3 === 0 ? '#ef4444' : i % 3 === 1 ? '#22c55e' : '#fde047'
      ctx.beginPath()
      ctx.arc(lx, ly, 2.4 * z, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  ctx.fillStyle = '#bae6fd'
  ctx.font = `700 ${Math.max(8, Math.round(9 * z))}px Cinzel, serif`
  ctx.textAlign = 'center'
  ctx.fillText('SHOWS', cx, sy + 5 * z)
  ctx.restore()
}

export function drawHolidayDecorationProp(
  ctx: CanvasRenderingContext2D,
  decorationId: string,
  sx: number,
  sy: number,
  z: number,
  timeSec: number,
) {
  const row = HOLIDAY_DECORATIONS_TABLE.find((d) => d.id === decorationId)
  if (!row) return
  ctx.save()
  const glow = 0.6 + 0.4 * Math.sin(timeSec * 4 + sx)
  const g = ctx.createRadialGradient(sx, sy - 8 * z, 1, sx, sy - 8 * z, 16 * z)
  g.addColorStop(0, `${row.accentColor}88`)
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(sx, sy - 8 * z, 16 * z * glow, 0, Math.PI * 2)
  ctx.fill()

  ctx.font = `${Math.round(16 * z)}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`
  ctx.textAlign = 'center'
  ctx.fillText(row.icon, sx, sy - 3 * z)
  ctx.restore()
}

export function drawGiftBoxDrop(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  z: number,
  timeSec: number,
) {
  const bob = Math.abs(Math.sin(timeSec * 4.5 + sx)) * 4 * z
  ctx.save()
  const halo = ctx.createRadialGradient(sx, sy - 8 * z - bob, 2, sx, sy - 8 * z - bob, 20 * z)
  halo.addColorStop(0, 'rgba(253, 224, 71, 0.75)')
  halo.addColorStop(1, 'rgba(253, 224, 71, 0)')
  ctx.fillStyle = halo
  ctx.beginPath()
  ctx.arc(sx, sy - 8 * z - bob, 20 * z, 0, Math.PI * 2)
  ctx.fill()

  // Wrapped crimson gift box with gold ribbon
  ctx.fillStyle = '#dc2626'
  ctx.strokeStyle = '#fde047'
  ctx.lineWidth = 1.6 * z
  ctx.beginPath()
  ctx.roundRect(sx - 8 * z, sy - 15 * z - bob, 16 * z, 14 * z, 2.5 * z)
  ctx.fill()
  ctx.stroke()

  ctx.fillStyle = '#fde047'
  ctx.fillRect(sx - 1.6 * z, sy - 15 * z - bob, 3.2 * z, 14 * z)
  ctx.fillRect(sx - 8 * z, sy - 9.5 * z - bob, 16 * z, 3 * z)

  ctx.fillStyle = '#fef08a'
  ctx.font = `800 ${Math.max(8, Math.round(8.5 * z))}px Inter, sans-serif`
  ctx.textAlign = 'center'
  ctx.fillText('GIFT!', sx, sy - 19 * z - bob)
  ctx.restore()
}

export function drawSantaSleigh(
  ctx: CanvasRenderingContext2D,
  progress: number,
  width: number,
  height: number,
  timeSec: number,
) {
  const x = -80 + progress * (width + 160)
  const y = height * 0.16 + Math.sin(progress * Math.PI * 2) * 26
  ctx.save()

  // Sparkling stardust trail
  for (let i = 1; i <= 14; i++) {
    const tx = x - i * 16
    const ty = y + Math.sin(timeSec * 6 + i) * 7
    const alpha = Math.max(0, 1 - i / 15) * 0.85
    ctx.fillStyle = i % 2 === 0 ? `rgba(253, 224, 71, ${alpha})` : `rgba(186, 230, 253, ${alpha})`
    ctx.beginPath()
    ctx.arc(tx, ty, 2.6 - i * 0.12, 0, Math.PI * 2)
    ctx.fill()
  }

  // Sleigh glow
  const glow = ctx.createRadialGradient(x, y, 4, x, y, 48)
  glow.addColorStop(0, 'rgba(253, 224, 71, 0.55)')
  glow.addColorStop(1, 'rgba(253, 224, 71, 0)')
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(x, y, 48, 0, Math.PI * 2)
  ctx.fill()

  ctx.font = '28px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('🛷', x, y + 6)
  ctx.font = '18px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'
  ctx.fillText('🦌🦌', x + 36, y + 2)
  ctx.restore()
}

export function drawWeatherAndAtmosphereOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  weather: WeatherId,
  nightFactor: number,
  christmasEnabled: boolean,
  timeSec: number,
) {
  ctx.save()

  // 1. Day/Night twilight overlay (3.7)
  if (nightFactor > 0.01) {
    ctx.fillStyle = `rgba(8, 16, 42, ${nightFactor * 0.44})`
    ctx.fillRect(0, 0, width, height)
  }

  // 2. Dynamic Weather FX (3.11)
  if (weather === 'rain' || weather === 'lightning_storm') {
    ctx.fillStyle =
      weather === 'lightning_storm' ? 'rgba(12, 20, 38, 0.34)' : 'rgba(20, 42, 68, 0.18)'
    ctx.fillRect(0, 0, width, height)

    const dropCount = weather === 'lightning_storm' ? 110 : 65
    ctx.strokeStyle =
      weather === 'lightning_storm' ? 'rgba(186, 230, 253, 0.45)' : 'rgba(148, 197, 232, 0.35)'
    ctx.lineWidth = 1.15
    ctx.beginPath()
    for (let i = 0; i < dropCount; i++) {
      const rx = ((i * 97.3 + timeSec * 210) % (width + 120)) - 60
      const ry = ((i * 53.7 + timeSec * 520) % (height + 80)) - 40
      ctx.moveTo(rx, ry)
      ctx.lineTo(rx - 7, ry + 18)
    }
    ctx.stroke()

    // Branching lightning bolts & brief sky flash
    if (weather === 'lightning_storm') {
      const cycle = timeSec % 4.6
      if (cycle < 0.22) {
        ctx.fillStyle = `rgba(241, 245, 249, ${(0.22 - cycle) * 1.1})`
        ctx.fillRect(0, 0, width, height)

        const bx = width * (0.25 + ((Math.floor(timeSec / 4.6) * 37) % 55) / 100)
        ctx.strokeStyle = '#fef9c3'
        ctx.lineWidth = 2.6
        ctx.beginPath()
        ctx.moveTo(bx, 0)
        ctx.lineTo(bx - 18, height * 0.22)
        ctx.lineTo(bx + 14, height * 0.38)
        ctx.lineTo(bx - 22, height * 0.62)
        ctx.stroke()
      }
    }
  } else if (weather === 'plasma_storm') {
    // Arcanepunk indigo/violet-blue plasma tempest
    ctx.fillStyle = 'rgba(42, 16, 78, 0.36)'
    ctx.fillRect(0, 0, width, height)

    const pulse = (timeSec % 3.2) < 0.24
    if (pulse) {
      ctx.fillStyle = 'rgba(34, 211, 238, 0.14)'
      ctx.fillRect(0, 0, width, height)
    }

    // Crackling cyan/magenta plasma arcs
    for (let a = 0; a < 3; a++) {
      const active = ((timeSec * 1.3 + a * 1.1) % 2.4) < 0.45
      if (!active) continue
      const sx = width * (0.18 + a * 0.3)
      const sy = height * 0.08
      ctx.strokeStyle = a % 2 === 0 ? 'rgba(34, 211, 238, 0.85)' : 'rgba(232, 121, 249, 0.85)'
      ctx.lineWidth = 2.2
      ctx.beginPath()
      ctx.moveTo(sx, sy)
      ctx.lineTo(sx + Math.sin(timeSec * 25 + a) * 28, sy + height * 0.2)
      ctx.lineTo(sx - Math.cos(timeSec * 19 + a) * 34, sy + height * 0.42)
      ctx.lineTo(sx + 18, sy + height * 0.6)
      ctx.stroke()
    }

    // Static embers / glowing wisps drifting across park
    for (let i = 0; i < 36; i++) {
      const px = (i * 73 + timeSec * (35 + (i % 4) * 12)) % width
      const py = (i * 41 + Math.sin(timeSec * 3 + i) * 30 + height) % height
      ctx.fillStyle = i % 2 === 0 ? 'rgba(34, 211, 238, 0.72)' : 'rgba(232, 121, 249, 0.72)'
      ctx.beginPath()
      ctx.arc(px, py, 2.0, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // 3. Gentle Christmas snowfall overlay (3.6)
  if (christmasEnabled) {
    ctx.fillStyle = 'rgba(241, 245, 249, 0.72)'
    for (let i = 0; i < 60; i++) {
      const sx = (i * 89.7 + Math.sin(timeSec * 0.9 + i) * 24 + width) % width
      const sy = (i * 47.3 + timeSec * (36 + (i % 3) * 14)) % height
      ctx.beginPath()
      ctx.arc(sx, sy, 1.4 + (i % 3) * 0.6, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  ctx.restore()
}

export function getCreatureSpriteFallbackSpecies(speciesId: string): SpeciesRow {
  return getSpeciesById(speciesId)
}
