import type { ContainmentTier, FloraId, MaturationStage } from '../data'

function stageScale(stage: MaturationStage): number {
  switch (stage) {
    case 'Sapling':
      return 0.56
    case 'Young':
      return 0.78
    case 'Mature':
      return 1.04
    case 'Ancient':
      return 1.24
  }
}

/**
 * Draws a distinct procedural graphic for each of the 8 flora types,
 * evolving cleanly across Sapling -> Young -> Mature -> Ancient
 * and adapting its palette/accents to the enclosure's tier.
 */
export function drawDistinctFlora(
  ctx: CanvasRenderingContext2D,
  floraId: FloraId,
  x: number,
  y: number,
  z: number,
  stage: MaturationStage,
  tier: ContainmentTier,
  timeSec: number,
  seed: number,
) {
  const s = stageScale(stage) * z
  const sway = Math.sin(timeSec * 2.2 + seed * 3.1) * (1.8 * s)
  const isAncient = stage === 'Ancient'
  const isMaturePlus = stage === 'Mature' || isAncient
  const isSupermax = tier === 'Supermax'
  const isResearch = tier === 'Research'

  ctx.save()

  // Ground shadow under every plant
  ctx.fillStyle = 'rgba(0,0,0,0.28)'
  ctx.beginPath()
  ctx.ellipse(x, y + 1.5 * z, 6.5 * s, 3 * s, 0, 0, Math.PI * 2)
  ctx.fill()

  switch (floraId) {
    case 'grass_tuft': {
      const blades = stage === 'Sapling' ? 4 : stage === 'Young' ? 6 : 8
      const baseColor = isSupermax ? '#4d6b53' : isResearch ? '#2dd4bf' : '#22c55e'
      const tipColor = isAncient ? '#fde68a' : isSupermax ? '#86efac' : '#6ee7b7'
      for (let i = 0; i < blades; i++) {
        const spread = ((i / (blades - 1)) - 0.5) * 11 * s
        const h = (8 + (i % 3) * 3.2) * s
        const grad = ctx.createLinearGradient(x, y, x + spread + sway, y - h)
        grad.addColorStop(0, baseColor)
        grad.addColorStop(1, tipColor)
        ctx.strokeStyle = grad
        ctx.lineWidth = Math.max(1, 1.5 * s)
        ctx.beginPath()
        ctx.moveTo(x + spread * 0.25, y)
        ctx.quadraticCurveTo(x + spread * 0.7 + sway * 0.5, y - h * 0.55, x + spread + sway, y - h)
        ctx.stroke()
      }
      if (isAncient) {
        // Golden seed heads
        ctx.fillStyle = '#fde68a'
        ctx.beginPath()
        ctx.arc(x - 3 * s + sway, y - 10 * s, 1.4 * z, 0, Math.PI * 2)
        ctx.arc(x + 3.5 * s + sway, y - 11 * s, 1.4 * z, 0, Math.PI * 2)
        ctx.fill()
      }
      break
    }

    case 'berry_bush': {
      const darkLeaf = isSupermax ? '#274336' : '#14532d'
      const midLeaf = isSupermax ? '#3b6650' : '#16a34a'
      const hiLeaf = isResearch ? '#34d399' : '#4ade80'
      const lobes: Array<[number, number, number]> =
        stage === 'Sapling'
          ? [
              [0, -3.5, 4.5],
              [-3, -2.5, 3.2],
              [3, -2.5, 3.2],
            ]
          : [
              [-4.5, -3.5, 4.8],
              [4.5, -3.5, 4.8],
              [0, -6.5, 5.8],
              [-2.2, -5.5, 4.2],
              [2.5, -5.2, 4.2],
            ]
      for (const [lx, ly, lr] of lobes) {
        ctx.fillStyle = darkLeaf
        ctx.beginPath()
        ctx.arc(x + lx * s + sway * 0.3, y + ly * s + 1 * s, lr * s, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = midLeaf
        ctx.beginPath()
        ctx.arc(x + lx * s + sway * 0.4, y + ly * s, lr * 0.85 * s, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.fillStyle = hiLeaf
      ctx.beginPath()
      ctx.arc(x - 1.5 * s + sway * 0.5, y - 7.2 * s, 3 * s, 0, Math.PI * 2)
      ctx.fill()

      // Vibrant berries (more abundant at Mature/Ancient)
      const berryCount = stage === 'Sapling' ? 2 : stage === 'Young' ? 4 : 6
      const berryCoords: Array<[number, number]> = [
        [-3.5, -4.5],
        [3.2, -4.8],
        [0, -7.2],
        [-1.8, -2.5],
        [2.4, -2.6],
        [0.6, -5.2],
      ]
      for (let i = 0; i < berryCount; i++) {
        const [bx, by] = berryCoords[i]
        ctx.fillStyle = isAncient ? '#fbbf24' : i % 2 === 0 ? '#f59e0b' : '#f43f5e'
        ctx.beginPath()
        ctx.arc(x + bx * s + sway * 0.4, y + by * s, 1.45 * s, 0, Math.PI * 2)
        ctx.fill()
      }
      break
    }

    case 'broadleaf_tree': {
      const trunkH = (stage === 'Sapling' ? 9 : stage === 'Young' ? 14 : 18) * s
      const trunkW = (stage === 'Sapling' ? 2 : 3.4) * s
      // Gnarled trunk & root flare
      ctx.fillStyle = isSupermax ? '#332924' : '#573a24'
      ctx.beginPath()
      ctx.moveTo(x - trunkW * 0.85, y + 1 * z)
      ctx.lineTo(x - trunkW * 0.45, y - trunkH)
      ctx.lineTo(x + trunkW * 0.45, y - trunkH)
      ctx.lineTo(x + trunkW * 0.85, y + 1 * z)
      ctx.closePath()
      ctx.fill()

      const cDark = isSupermax ? '#1e3a32' : isAncient ? '#0f766e' : '#065f46'
      const cMid = isSupermax ? '#2e5948' : isAncient ? '#10b981' : '#16a34a'
      const cLight = isAncient ? '#5eead4' : isResearch ? '#34d399' : '#4ade80'

      if (stage === 'Sapling') {
        // Slender twig crown
        ctx.fillStyle = cMid
        ctx.beginPath()
        ctx.ellipse(x - 3 * s + sway, y - trunkH - 1 * s, 3.8 * s, 2.2 * s, -0.4, 0, Math.PI * 2)
        ctx.ellipse(x + 3 * s + sway, y - trunkH - 1.5 * s, 3.8 * s, 2.2 * s, 0.4, 0, Math.PI * 2)
        ctx.fill()
      } else {
        // Multi-lobed oak canopy
        const clusters: Array<[number, number, number, string]> = [
          [-6.5, -trunkH / s + 1, 6.2, cDark],
          [6.5, -trunkH / s + 1, 6.0, cDark],
          [0, -trunkH / s - 3.5, 7.8, cMid],
          [-3.2, -trunkH / s - 2.5, 5.2, cMid],
          [3.4, -trunkH / s - 2.8, 5.0, cMid],
          [-1.5, -trunkH / s - 5.2, 4.4, cLight],
        ]
        for (const [cxOff, cyOff, r, col] of clusters) {
          ctx.fillStyle = col
          ctx.beginPath()
          ctx.arc(x + cxOff * s + sway * 0.55, y + cyOff * s, r * s, 0, Math.PI * 2)
          ctx.fill()
        }
        // Ancient hanging glowing vines
        if (isAncient) {
          ctx.strokeStyle = 'rgba(103, 232, 249, 0.72)'
          ctx.lineWidth = 1.1 * z
          for (const vx of [-5.5, 0.5, 5.5]) {
            ctx.beginPath()
            ctx.moveTo(x + vx * s + sway * 0.5, y - trunkH + 2 * s)
            ctx.lineTo(x + vx * s + sway * 1.1, y - trunkH + 9 * s)
            ctx.stroke()
          }
        }
      }
      break
    }

    case 'conifer_pine': {
      const tiers = stage === 'Sapling' ? 1 : stage === 'Young' ? 2 : stage === 'Mature' ? 3 : 4
      const trunkH = (5 + tiers * 3.5) * s
      ctx.fillStyle = '#3f2a1d'
      ctx.fillRect(x - 1.5 * s, y - trunkH * 0.45, 3 * s, trunkH * 0.5)

      const darkPine = isSupermax ? '#1e2f2e' : '#064e3b'
      const lightPine = isAncient ? '#2dd4bf' : isSupermax ? '#33524d' : '#059669'

      for (let t = 0; t < tiers; t++) {
        const baseW = (10.5 - t * 1.8) * s
        const tierY = y - (4.5 + t * 5.2) * s
        const tipY = tierY - (8.5 - t * 0.8) * s
        const sw = sway * ((t + 1) / tiers) * 0.65

        ctx.fillStyle = darkPine
        ctx.beginPath()
        ctx.moveTo(x + sw, tipY)
        ctx.lineTo(x + baseW + sw * 0.3, tierY)
        ctx.lineTo(x - baseW + sw * 0.3, tierY)
        ctx.closePath()
        ctx.fill()

        // Left sunlit half for crisp 3D pine facet
        ctx.fillStyle = lightPine
        ctx.beginPath()
        ctx.moveTo(x + sw, tipY)
        ctx.lineTo(x + sw * 0.3, tierY)
        ctx.lineTo(x - baseW * 0.92 + sw * 0.3, tierY)
        ctx.closePath()
        ctx.fill()
      }
      break
    }

    case 'water_fern': {
      const fronds = stage === 'Sapling' ? 4 : stage === 'Young' ? 6 : 8
      const frondCol = isSupermax ? '#2f635c' : '#14b8a6'
      const tipCol = isAncient ? '#99f6e4' : '#5eead4'
      for (let i = 0; i < fronds; i++) {
        const angle = (i / fronds) * Math.PI * 2 + 0.3
        const len = (8.5 + (i % 2) * 3) * s
        const ex = x + Math.cos(angle) * len + sway * 0.4
        const ey = y - 3.5 * s + Math.sin(angle) * len * 0.42
        const ctrlX = x + Math.cos(angle) * len * 0.5
        const ctrlY = y - (9 + (i % 2) * 2) * s

        ctx.strokeStyle = frondCol
        ctx.lineWidth = 1.6 * s
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.quadraticCurveTo(ctrlX, ctrlY, ex, ey)
        ctx.stroke()

        // Feather leaflets along frond
        ctx.fillStyle = tipCol
        ctx.beginPath()
        ctx.ellipse(
          (ctrlX + ex) * 0.5,
          (ctrlY + ey) * 0.5,
          2.2 * s,
          1 * s,
          angle,
          0,
          Math.PI * 2,
        )
        ctx.fill()
      }
      break
    }

    case 'crystal_reed': {
      const stalks = stage === 'Sapling' ? 3 : stage === 'Young' ? 4 : 6
      const glint = 0.65 + 0.35 * Math.sin(timeSec * 4.2 + seed)
      for (let i = 0; i < stalks; i++) {
        const ox = ((i / (stalks - 1)) - 0.5) * 9 * s
        const h = (11 + (i % 3) * 4) * s
        const sw = sway * (0.7 + (i % 2) * 0.3)

        // Slender stalk
        ctx.strokeStyle = '#0e7490'
        ctx.lineWidth = 1.3 * s
        ctx.beginPath()
        ctx.moveTo(x + ox * 0.4, y)
        ctx.lineTo(x + ox + sw, y - h)
        ctx.stroke()

        // Faceted crystalline diamond plume at stalk tip
        const tx = x + ox + sw
        const ty = y - h
        ctx.fillStyle = `rgba(125, 211, 252, ${glint})`
        ctx.beginPath()
        ctx.moveTo(tx, ty - 4.2 * s)
        ctx.lineTo(tx + 2.3 * s, ty)
        ctx.lineTo(tx, ty + 3.2 * s)
        ctx.lineTo(tx - 2.3 * s, ty)
        ctx.closePath()
        ctx.fill()

        ctx.fillStyle = '#e0f2fe'
        ctx.beginPath()
        ctx.moveTo(tx, ty - 4.2 * s)
        ctx.lineTo(tx + 0.8 * s, ty)
        ctx.lineTo(tx - 1.6 * s, ty)
        ctx.closePath()
        ctx.fill()
      }
      break
    }

    case 'glow_fungi': {
      const pulse = 0.72 + 0.28 * Math.sin(timeSec * 3.1 + seed)
      // Bioluminescent ground halo
      const glowR = (isMaturePlus ? 16 : 11) * s
      const aura = ctx.createRadialGradient(x, y - 4 * s, 1, x, y - 4 * s, glowR)
      aura.addColorStop(0, `rgba(34, 211, 238, ${0.42 * pulse})`)
      aura.addColorStop(1, 'rgba(34, 211, 238, 0)')
      ctx.fillStyle = aura
      ctx.beginPath()
      ctx.arc(x, y - 4 * s, glowR, 0, Math.PI * 2)
      ctx.fill()

      const caps: Array<[number, number, number]> =
        stage === 'Sapling'
          ? [[0, 6.5, 4.2]]
          : stage === 'Young'
            ? [
                [-4, 6.5, 3.6],
                [2.5, 9.5, 5.2],
              ]
            : [
                [-5.5, 7.5, 4.0],
                [5.5, 6.8, 3.8],
                [0, 12.2, 6.4],
              ]

      for (const [ox, h, r] of caps) {
        const cx = x + ox * s
        const cy = y - h * s
        // Curved pale stalk
        ctx.strokeStyle = '#cbd5e1'
        ctx.lineWidth = Math.max(1.2, r * 0.36 * s)
        ctx.beginPath()
        ctx.moveTo(cx * 0.98 + x * 0.02, y)
        ctx.quadraticCurveTo(cx - 1.2 * s, y - h * 0.5 * s, cx, cy + 1 * s)
        ctx.stroke()

        // Glowing domed mushroom cap
        const capGrad = ctx.createRadialGradient(cx - r * 0.25 * s, cy - r * 0.3 * s, 1, cx, cy, r * s)
        capGrad.addColorStop(0, '#cffafe')
        capGrad.addColorStop(0.45, '#06b6d4')
        capGrad.addColorStop(1, '#155e75')
        ctx.fillStyle = capGrad
        ctx.beginPath()
        ctx.ellipse(cx, cy, r * s, r * 0.62 * s, 0, Math.PI, Math.PI * 2)
        ctx.lineTo(cx + r * s, cy + 1.2 * s)
        ctx.quadraticCurveTo(cx, cy + 2.8 * s, cx - r * s, cy + 1.2 * s)
        ctx.closePath()
        ctx.fill()

        // Luminous cap spots
        ctx.fillStyle = `rgba(254, 249, 195, ${pulse})`
        ctx.beginPath()
        ctx.arc(cx - r * 0.35 * s, cy - r * 0.22 * s, 1.1 * s, 0, Math.PI * 2)
        ctx.arc(cx + r * 0.3 * s, cy - r * 0.14 * s, 0.9 * s, 0, Math.PI * 2)
        ctx.fill()
      }
      break
    }

    case 'blight_thorn': {
      // Twisted charcoal deadwood & barbed crimson thorns
      const branches = stage === 'Sapling' ? 2 : stage === 'Young' ? 3 : 4
      ctx.strokeStyle = '#33292d'
      ctx.lineWidth = 2.2 * s
      ctx.lineCap = 'round'

      for (let i = 0; i < branches; i++) {
        const dir = i % 2 === 0 ? -1 : 1
        const h = (10 + i * 2.8) * s
        const midX = x + dir * (3.5 + i * 1.3) * s
        const midY = y - h * 0.52
        const tipX = x + dir * (6.5 + i * 1.8) * s - dir * 2.5 * s
        const tipY = y - h

        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(midX, midY)
        ctx.lineTo(tipX, tipY)
        ctx.stroke()

        // Barbed crimson thorns
        ctx.strokeStyle = '#e11d48'
        ctx.lineWidth = 1.2 * s
        ctx.beginPath()
        ctx.moveTo(midX, midY)
        ctx.lineTo(midX + dir * 3 * s, midY - 2 * s)
        ctx.stroke()
        ctx.strokeStyle = '#33292d'
        ctx.lineWidth = 2.0 * s

        // Glowing abyssal thorn buds at Mature/Ancient
        if (isMaturePlus) {
          ctx.fillStyle = isAncient ? '#fb7185' : '#be123c'
          ctx.beginPath()
          ctx.arc(tipX, tipY, 1.8 * s, 0, Math.PI * 2)
          ctx.fill()
        }
      }

      // Iron cage braces when grown inside a Supermax vault
      if (isSupermax && isMaturePlus) {
        ctx.strokeStyle = 'rgba(180, 130, 55, 0.55)'
        ctx.lineWidth = 1.1 * z
        ctx.beginPath()
        ctx.ellipse(x, y - 3.5 * s, 5.5 * s, 2.2 * s, 0, 0, Math.PI * 2)
        ctx.stroke()
      }
      break
    }
  }

  ctx.restore()
}

/**
 * Draws the 3 interactive environmental props inside every enclosure:
 * 1. Food Trough / Feeding Basin
 * 2. Water Basin / Pond (with animated drinking ripples)
 * 3. Tier-styled Shelter Alcove
 */
export function drawEnclosureInteractiveProps(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  iw: number,
  ih: number,
  z: number,
  tier: ContainmentTier,
  timeSec: number,
  isEatingHere: boolean,
  isDrinkingHere: boolean,
) {
  ctx.save()

  // 1. Food Trough (West-South quadrant: local offset -0.24, +0.12)
  const fx = cx - iw * 0.24
  const fy = cy + ih * 0.12
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.34)'
  ctx.beginPath()
  ctx.ellipse(fx, fy + 2 * z, 9.5 * z, 4.8 * z, 0, 0, Math.PI * 2)
  ctx.fill()
  // Brass/iron trough base
  ctx.fillStyle = tier === 'Supermax' ? '#27313d' : '#5c3c24'
  ctx.strokeStyle = '#c99a44'
  ctx.lineWidth = 1.2 * z
  ctx.beginPath()
  ctx.roundRect(fx - 8 * z, fy - 4.5 * z, 16 * z, 6.5 * z, 2.5 * z)
  ctx.fill()
  ctx.stroke()
  // Golden fodder / rations heap inside
  ctx.fillStyle = tier === 'Supermax' ? '#dc2626' : '#f59e0b'
  ctx.beginPath()
  ctx.ellipse(fx, fy - 4 * z, 6.2 * z, 2.6 * z, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#fde68a'
  ctx.beginPath()
  ctx.ellipse(fx - 1.2 * z, fy - 4.6 * z, 3.2 * z, 1.2 * z, 0, 0, Math.PI * 2)
  ctx.fill()

  if (isEatingHere) {
    // Rising golden nibble particles
    for (let i = 0; i < 3; i++) {
      const p = (timeSec * 2.4 + i * 0.33) % 1
      ctx.fillStyle = `rgba(253, 224, 71, ${1 - p})`
      ctx.beginPath()
      ctx.arc(fx + (i - 1) * 4 * z, fy - 7 * z - p * 8 * z, 1.3 * z, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // 2. Water Basin / Pond (East quadrant: local offset +0.23, +0.08)
  const wx = cx + iw * 0.23
  const wy = cy + ih * 0.08
  // Stone/copper rim
  ctx.fillStyle = tier === 'Supermax' ? '#334155' : '#64748b'
  ctx.beginPath()
  ctx.ellipse(wx, wy, 12.5 * z, 6.8 * z, 0, 0, Math.PI * 2)
  ctx.fill()
  // Shimmering water surface
  const waterGrad = ctx.createRadialGradient(wx - 2 * z, wy - 1 * z, 1, wx, wy, 11 * z)
  waterGrad.addColorStop(0, '#67e8f9')
  waterGrad.addColorStop(0.65, '#0891b2')
  waterGrad.addColorStop(1, '#164e63')
  ctx.fillStyle = waterGrad
  ctx.beginPath()
  ctx.ellipse(wx, wy, 10.2 * z, 5.2 * z, 0, 0, Math.PI * 2)
  ctx.fill()

  // Subtle ambient shimmer or active drinking concentric ripples
  const rippleCount = isDrinkingHere ? 2 : 1
  for (let r = 0; r < rippleCount; r++) {
    const p = (timeSec * (isDrinkingHere ? 1.5 : 0.6) + r * 0.5) % 1
    ctx.strokeStyle = `rgba(207, 250, 254, ${(1 - p) * (isDrinkingHere ? 0.85 : 0.38)})`
    ctx.lineWidth = (isDrinkingHere ? 1.4 : 0.9) * z
    ctx.beginPath()
    ctx.ellipse(wx, wy, (2 + p * 7.5) * z, (1 + p * 3.8) * z, 0, 0, Math.PI * 2)
    ctx.stroke()
  }

  // 3. Shelter Alcove (North interior: local offset 0, -0.22)
  const shX = cx
  const shY = cy - ih * 0.21
  if (tier === 'Supermax') {
    // Riveted iron bunker alcove
    ctx.fillStyle = '#1e293b'
    ctx.strokeStyle = '#b45309'
    ctx.lineWidth = 1.2 * z
    ctx.beginPath()
    ctx.roundRect(shX - 10 * z, shY - 12 * z, 20 * z, 12 * z, [5 * z, 5 * z, 0, 0])
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#090d13'
    ctx.beginPath()
    ctx.arc(shX, shY, 5.5 * z, Math.PI, Math.PI * 2)
    ctx.fill()
  } else if (tier === 'Research') {
    // Curved cyan glass observatory nook
    ctx.fillStyle = 'rgba(34, 211, 238, 0.22)'
    ctx.strokeStyle = '#67e8f9'
    ctx.lineWidth = 1.2 * z
    ctx.beginPath()
    ctx.arc(shX, shY, 10 * z, Math.PI, Math.PI * 2)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    // Brass rib
    ctx.strokeStyle = '#d4a34b'
    ctx.beginPath()
    ctx.moveTo(shX, shY - 10 * z)
    ctx.lineTo(shX, shY)
    ctx.stroke()
  } else {
    // Sanctuary timber & brass canopy shelter
    ctx.strokeStyle = '#78350f'
    ctx.lineWidth = 1.6 * z
    ctx.beginPath()
    ctx.moveTo(shX - 8 * z, shY)
    ctx.lineTo(shX - 8 * z, shY - 9 * z)
    ctx.moveTo(shX + 8 * z, shY)
    ctx.lineTo(shX + 8 * z, shY - 9 * z)
    ctx.stroke()
    // Pitched copper-green roof
    ctx.fillStyle = '#2d6a5c'
    ctx.strokeStyle = '#d4a34b'
    ctx.lineWidth = 1.2 * z
    ctx.beginPath()
    ctx.moveTo(shX, shY - 15 * z)
    ctx.lineTo(shX + 11 * z, shY - 8.5 * z)
    ctx.lineTo(shX - 11 * z, shY - 8.5 * z)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  }

  ctx.restore()
}

/**
 * Draws the Lantern Wisp as a glowing procedural Canvas floating teardrop flame
 * with a soft pulsing aura, subtle vertical bobbing, and rising ember sparks.
 */
export function drawWispFloatingFlame(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  timeSec: number,
  phase: number,
  agitated: boolean,
) {
  ctx.save()
  const flicker = Math.sin(timeSec * 9.5 + phase) * 1.4 * z
  const pulse = 0.8 + 0.2 * Math.sin(timeSec * 4.5 + phase)
  const flameH = (19 + Math.sin(timeSec * 7 + phase) * 2.2) * z
  const flameW = 9.5 * z

  // Soft pulsing outer aura
  const auraR = 23 * z * pulse
  const aura = ctx.createRadialGradient(x, y - flameH * 0.35, 1, x, y - flameH * 0.35, auraR)
  if (agitated) {
    aura.addColorStop(0, 'rgba(248, 113, 113, 0.72)')
    aura.addColorStop(0.5, 'rgba(239, 68, 68, 0.28)')
    aura.addColorStop(1, 'rgba(239, 68, 68, 0)')
  } else {
    aura.addColorStop(0, 'rgba(56, 242, 230, 0.68)')
    aura.addColorStop(0.45, 'rgba(34, 211, 238, 0.28)')
    aura.addColorStop(1, 'rgba(34, 211, 238, 0)')
  }
  ctx.fillStyle = aura
  ctx.beginPath()
  ctx.arc(x, y - flameH * 0.35, auraR, 0, Math.PI * 2)
  ctx.fill()

  // Outer teardrop flame body
  const outerGrad = ctx.createLinearGradient(x, y - flameH, x, y + 3 * z)
  if (agitated) {
    outerGrad.addColorStop(0, '#fecaca')
    outerGrad.addColorStop(0.45, '#ef4444')
    outerGrad.addColorStop(1, '#991b1b')
  } else {
    outerGrad.addColorStop(0, '#cffafe')
    outerGrad.addColorStop(0.48, '#22d3ee')
    outerGrad.addColorStop(1, '#0e7490')
  }
  ctx.fillStyle = outerGrad
  ctx.beginPath()
  ctx.moveTo(x + flicker, y - flameH)
  ctx.bezierCurveTo(
    x + flameW * 0.9,
    y - flameH * 0.55,
    x + flameW * 1.05,
    y + 1.5 * z,
    x,
    y + 3 * z,
  )
  ctx.bezierCurveTo(
    x - flameW * 1.05,
    y + 1.5 * z,
    x - flameW * 0.9,
    y - flameH * 0.55,
    x + flicker,
    y - flameH,
  )
  ctx.closePath()
  ctx.fill()

  // Inner golden-amber flame core
  const innerGrad = ctx.createLinearGradient(x, y - flameH * 0.65, x, y + 1 * z)
  innerGrad.addColorStop(0, '#fef9c3')
  innerGrad.addColorStop(0.55, '#fbbf24')
  innerGrad.addColorStop(1, '#f59e0b')
  ctx.fillStyle = innerGrad
  ctx.beginPath()
  ctx.moveTo(x + flicker * 0.6, y - flameH * 0.66)
  ctx.bezierCurveTo(
    x + flameW * 0.52,
    y - flameH * 0.32,
    x + flameW * 0.56,
    y + 0.5 * z,
    x,
    y + 1.4 * z,
  )
  ctx.bezierCurveTo(
    x - flameW * 0.56,
    y + 0.5 * z,
    x - flameW * 0.52,
    y - flameH * 0.32,
    x + flicker * 0.6,
    y - flameH * 0.66,
  )
  ctx.closePath()
  ctx.fill()

  // Incandescent white center spark
  ctx.fillStyle = '#fffbeb'
  ctx.beginPath()
  ctx.ellipse(x, y - 3.2 * z, 2.4 * z, 3.6 * z, 0, 0, Math.PI * 2)
  ctx.fill()

  // Rising tiny flame sparks
  for (let i = 0; i < 3; i++) {
    const p = (timeSec * 0.9 + i * 0.33 + phase) % 1
    const sx = x + Math.sin(timeSec * 5 + i * 2) * 5.5 * z
    const sy = y - flameH * 0.6 - p * 14 * z
    ctx.fillStyle = agitated
      ? `rgba(252, 165, 165, ${1 - p})`
      : i % 2 === 0
        ? `rgba(165, 243, 252, ${1 - p})`
        : `rgba(253, 230, 138, ${1 - p})`
    ctx.beginPath()
    ctx.arc(sx, sy, (1.5 - p * 0.6) * z, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.restore()
}
