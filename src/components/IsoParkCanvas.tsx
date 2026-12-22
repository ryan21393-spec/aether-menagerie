import React, { useEffect, useRef, useState } from 'react'
import { LocateFixed, Minus, Plus } from 'lucide-react'
import {
  classifyEnclosureHabitat,
  getMaturationStage,
  getSpeciesById,
  type ContainmentTier,
  type FloraId,
} from '../data'
import { computeEnclosureMetrics, getTile, type ParkState, type ParkTile } from '../sim'
import {
  drawDistinctFlora,
  drawEnclosureInteractiveProps,
  drawWispFloatingFlame,
} from './floraRenderer'

export type BuildTool =
  | { mode: 'inspect' }
  | { mode: 'build'; tier: ContainmentTier }
  | { mode: 'path' }
  | { mode: 'demolish' }

export interface CameraFocusRequest {
  x: number
  y: number
  nonce: number
}

interface IsoParkCanvasProps {
  state: ParkState
  tool: BuildTool
  selectedEnclosureId: string | null
  focusRequest: CameraFocusRequest | null
  onTileClick: (x: number, y: number) => void
}

type CreatureActivity =
  | 'roaming'
  | 'to_food'
  | 'eating'
  | 'to_water'
  | 'drinking'
  | 'to_shelter'
  | 'resting'

interface CreatureMotion {
  lx: number
  ly: number
  tx: number
  ty: number
  phase: number
  activity: CreatureActivity
  stateTimer: number
}

interface GuestAgent {
  id: number
  gx: number
  gy: number
  tx: number
  ty: number
  pauseSec: number
  coatColor: string
  hatColor: string
  sparkleTimer: number
}

interface AirshipPuff {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  radius: number
}

// Generous isometric tile dimensions for roomy, detailed enclosures
const TILE_W = 164
const TILE_H = 82
const SLAB_H = 22
const MIN_ZOOM = 0.48
const MAX_ZOOM = 2.65
const DEFAULT_ZOOM = 0.78

const GUEST_COATS = ['#b45309', '#0f766e', '#9f1239', '#475569', '#a16207', '#1d4ed8', '#6b21a8']

// 12 well-spaced interior slots (normalized to inset diamond iw, ih) keeping central walkways & props clear
const FLORA_SLOTS: ReadonlyArray<[number, number]> = [
  [-0.27, -0.1],
  [0.26, -0.11],
  [-0.14, -0.2],
  [0.14, -0.2],
  [-0.31, 0.01],
  [0.31, -0.02],
  [-0.12, 0.21],
  [0.11, 0.22],
  [0.0, 0.26],
  [-0.21, -0.16],
  [0.2, -0.16],
  [0.02, -0.02],
]

// Interactive station anchor coordinates (normalized to inset diamond)
const FOOD_TARGET: [number, number] = [-0.17, 0.1]
const WATER_TARGET: [number, number] = [0.16, 0.07]
const SHELTER_TARGET: [number, number] = [0.0, -0.14]

function isoToScreen(
  gx: number,
  gy: number,
  originX: number,
  originY: number,
  zoom: number,
): { sx: number; sy: number } {
  const halfW = TILE_W * 0.5 * zoom
  const halfH = TILE_H * 0.5 * zoom
  return {
    sx: originX + (gx - gy) * halfW,
    sy: originY + (gx + gy) * halfH,
  }
}

function screenToIso(
  sx: number,
  sy: number,
  originX: number,
  originY: number,
  zoom: number,
): { gx: number; gy: number } {
  const halfW = TILE_W * 0.5 * zoom
  const halfH = TILE_H * 0.5 * zoom
  const dx = sx - originX
  const dy = sy - originY
  const gx = (dx / halfW + dy / halfH) * 0.5
  const gy = (dy / halfH - dx / halfW) * 0.5
  return { gx: Math.floor(gx), gy: Math.floor(gy) }
}

function drawDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
) {
  ctx.beginPath()
  ctx.moveTo(cx, cy)
  ctx.lineTo(cx + w * 0.5, cy + h * 0.5)
  ctx.lineTo(cx, cy + h)
  ctx.lineTo(cx - w * 0.5, cy + h * 0.5)
  ctx.closePath()
}

function seededRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123
  return x - Math.floor(x)
}

export const IsoParkCanvas: React.FC<IsoParkCanvasProps> = ({
  state,
  tool,
  selectedEnclosureId,
  focusRequest,
  onTileClick,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const stateRef = useRef(state)
  const toolRef = useRef(tool)
  const selectedEncRef = useRef(selectedEnclosureId)
  stateRef.current = state
  toolRef.current = tool
  selectedEncRef.current = selectedEnclosureId

  // Smooth interpolated camera (current lerps toward target every frame)
  const cameraRef = useRef({
    panX: 0,
    panY: 16,
    zoom: DEFAULT_ZOOM,
    targetPanX: 0,
    targetPanY: 16,
    targetZoom: DEFAULT_ZOOM,
  })
  const [zoomDisplay, setZoomDisplay] = useState(Math.round(DEFAULT_ZOOM * 100))
  const hoverTileRef = useRef<{ x: number; y: number } | null>(null)
  const dragRef = useRef<{
    active: boolean
    moved: boolean
    startX: number
    startY: number
    origPanX: number
    origPanY: number
  }>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    origPanX: 0,
    origPanY: 0,
  })

  const creatureMotionRef = useRef<Record<string, CreatureMotion>>({})
  const guestsRef = useRef<GuestAgent[]>([])
  const puffsRef = useRef<AirshipPuff[]>([])
  const guestCounterRef = useRef(1)

  const setTargetZoom = (nextZoom: number) => {
    const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(nextZoom.toFixed(2))))
    cameraRef.current.targetZoom = clamped
    setZoomDisplay(Math.round(clamped * 100))
  }

  const adjustZoom = (delta: number) => {
    setTargetZoom(cameraRef.current.targetZoom + delta)
  }

  const resetCamera = () => {
    cameraRef.current.targetPanX = 0
    cameraRef.current.targetPanY = 16
    setTargetZoom(DEFAULT_ZOOM)
  }

  // Smoothly focus and zoom in on an enclosure when requested by the Inspector
  useEffect(() => {
    if (!focusRequest) return
    const targetZoom = 1.85
    const halfW = TILE_W * 0.5 * targetZoom
    const halfH = TILE_H * 0.5 * targetZoom
    const gx = focusRequest.x + 0.5
    const gy = focusRequest.y + 0.5
    const gridTotalH = stateRef.current.gridSize * TILE_H * targetZoom
    cameraRef.current.targetZoom = targetZoom
    cameraRef.current.targetPanX = -(gx - gy) * halfW
    cameraRef.current.targetPanY = gridTotalH * 0.5 - (gx + gy) * halfH
    setZoomDisplay(Math.round(targetZoom * 100))
  }, [focusRequest])

  useEffect(() => {
    const container = containerRef.current
    const canvas = canvasRef.current
    if (!container || !canvas) return

    let width = container.clientWidth
    let height = container.clientHeight
    let dpr = Math.min(window.devicePixelRatio || 1, 2)

    const resize = () => {
      width = container.clientWidth
      height = container.clientHeight
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.max(1, Math.floor(width * dpr))
      canvas.height = Math.max(1, Math.floor(height * dpr))
    }

    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(container)

    let rafId = 0
    let lastTs = performance.now()

    const renderFrame = (ts: number) => {
      const dt = Math.min(0.05, (ts - lastTs) / 1000)
      lastTs = ts
      const timeSec = ts / 1000

      const ctx = canvas.getContext('2d')
      if (!ctx) {
        rafId = requestAnimationFrame(renderFrame)
        return
      }

      const curState = stateRef.current
      const curTool = toolRef.current
      const curSelected = selectedEncRef.current
      const cam = cameraRef.current

      // Smooth damped camera interpolation
      const smooth = 1 - Math.exp(-11 * dt)
      cam.zoom += (cam.targetZoom - cam.zoom) * smooth
      cam.panX += (cam.targetPanX - cam.panX) * smooth
      cam.panY += (cam.targetPanY - cam.panY) * smooth

      ctx.save()
      ctx.scale(dpr, dpr)

      // 1. Atmospheric arcanepunk dusk background
      const bgGrad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.42,
        40,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.78,
      )
      bgGrad.addColorStop(0, '#182430')
      bgGrad.addColorStop(0.55, '#101720')
      bgGrad.addColorStop(1, '#090d13')
      ctx.fillStyle = bgGrad
      ctx.fillRect(0, 0, width, height)

      // Subtle floating distant ambient aether motes
      ctx.save()
      for (let i = 0; i < 24; i++) {
        const mx = (seededRand(i + 10) * width + timeSec * (4 + (i % 4))) % width
        const my = (seededRand(i + 40) * height - timeSec * (3 + (i % 3)) + height) % height
        const alpha = 0.08 + 0.08 * Math.sin(timeSec * 1.4 + i)
        ctx.fillStyle = i % 3 === 0 ? `rgba(34,211,238,${alpha})` : `rgba(245,158,11,${alpha})`
        ctx.beginPath()
        ctx.arc(mx, my, 1.4 + (i % 2), 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()

      // Lockdown red ambient edge strobe
      if (curState.lockdownDays > 0) {
        const pulse = 0.08 + 0.09 * Math.sin(timeSec * 6.5)
        const alarmGrad = ctx.createRadialGradient(
          width * 0.5,
          height * 0.5,
          width * 0.25,
          width * 0.5,
          height * 0.5,
          width * 0.72,
        )
        alarmGrad.addColorStop(0, 'rgba(220,38,38,0)')
        alarmGrad.addColorStop(1, `rgba(220,38,38,${pulse})`)
        ctx.fillStyle = alarmGrad
        ctx.fillRect(0, 0, width, height)
      }

      const z = cam.zoom
      const gridTotalH = curState.gridSize * TILE_H * z
      const originX = width * 0.5 + cam.panX
      const originY = height * 0.5 - gridTotalH * 0.5 + cam.panY
      const tw = TILE_W * z
      const th = TILE_H * z

      // 2. Estate stone plinth underneath the isometric grid
      const topPt = isoToScreen(0, 0, originX, originY, z)
      const rightPt = isoToScreen(curState.gridSize, 0, originX, originY, z)
      const bottomPt = isoToScreen(curState.gridSize, curState.gridSize, originX, originY, z)
      const leftPt = isoToScreen(0, curState.gridSize, originX, originY, z)
      const plinthDepth = SLAB_H * z

      // Soft island drop shadow
      ctx.save()
      ctx.fillStyle = 'rgba(0,0,0,0.45)'
      ctx.beginPath()
      ctx.moveTo(topPt.sx, topPt.sy + plinthDepth + 12 * z)
      ctx.lineTo(rightPt.sx + 6 * z, rightPt.sy + plinthDepth + 14 * z)
      ctx.lineTo(bottomPt.sx, bottomPt.sy + plinthDepth + 18 * z)
      ctx.lineTo(leftPt.sx - 6 * z, leftPt.sy + plinthDepth + 14 * z)
      ctx.closePath()
      ctx.fill()
      ctx.restore()

      // Left-bottom stone retaining face
      ctx.beginPath()
      ctx.moveTo(leftPt.sx, leftPt.sy)
      ctx.lineTo(bottomPt.sx, bottomPt.sy)
      ctx.lineTo(bottomPt.sx, bottomPt.sy + plinthDepth)
      ctx.lineTo(leftPt.sx, leftPt.sy + plinthDepth)
      ctx.closePath()
      ctx.fillStyle = '#212933'
      ctx.fill()
      ctx.strokeStyle = 'rgba(182,135,55,0.35)'
      ctx.lineWidth = 1
      ctx.stroke()

      // Right-bottom stone retaining face
      ctx.beginPath()
      ctx.moveTo(bottomPt.sx, bottomPt.sy)
      ctx.lineTo(rightPt.sx, rightPt.sy)
      ctx.lineTo(rightPt.sx, rightPt.sy + plinthDepth)
      ctx.lineTo(bottomPt.sx, bottomPt.sy + plinthDepth)
      ctx.closePath()
      ctx.fillStyle = '#171d25'
      ctx.fill()
      ctx.stroke()

      // 3. Sync guest agents with park state
      updateGuests(curState, dt)

      // 4. Draw all tiles in back-to-front painter's order (x + y)
      const hover = hoverTileRef.current
      for (let sum = 0; sum <= (curState.gridSize - 1) * 2; sum++) {
        for (let x = 0; x < curState.gridSize; x++) {
          const y = sum - x
          if (y < 0 || y >= curState.gridSize) continue
          const tile = getTile(curState, x, y)
          if (!tile) continue

          const { sx, sy } = isoToScreen(x, y, originX, originY, z)
          const isHovered = hover?.x === x && hover?.y === y
          const isSelected = Boolean(tile.enclosureId && tile.enclosureId === curSelected)

          drawBaseTile(ctx, tile, sx, sy, tw, th, z, timeSec)

          if (tile.kind === 'enclosure' && tile.enclosureId) {
            const enc = curState.enclosures[tile.enclosureId]
            if (enc) {
              drawEnclosure(
                ctx,
                curState,
                enc,
                sx,
                sy,
                tw,
                th,
                z,
                timeSec,
                dt,
                isSelected,
                creatureMotionRef.current,
              )
            }
          } else if (tile.kind === 'dock') {
            drawAirshipDock(ctx, sx, sy, tw, th, z, timeSec)
          } else if (tile.kind === 'gate') {
            drawMainGate(ctx, sx, sy, tw, th, z, timeSec)
          }

          if (isHovered) {
            drawHoverOverlay(ctx, curTool, tile, sx, sy, tw, th, z)
          }
        }
      }

      // 5. Draw wandering guests sorted by screen Y
      const sortedGuests = [...guestsRef.current].sort((a, b) => a.gx + a.gy - (b.gx + b.gy))
      const isPanicking =
        curState.panicDays > 0 ||
        curState.lockdownDays > 0 ||
        curState.lastDailySummary.activeBreaches > 0

      for (const guest of sortedGuests) {
        const pt = isoToScreen(guest.gx + 0.5, guest.gy + 0.5, originX, originY, z)
        const bob = Math.abs(Math.sin(timeSec * (isPanicking ? 14 : 6.5) + guest.id)) * 2.2 * z

        ctx.fillStyle = 'rgba(0,0,0,0.42)'
        ctx.beginPath()
        ctx.ellipse(pt.sx, pt.sy + 1 * z, 3.6 * z, 1.9 * z, 0, 0, Math.PI * 2)
        ctx.fill()

        ctx.fillStyle = guest.coatColor
        ctx.beginPath()
        ctx.ellipse(pt.sx, pt.sy - 3.6 * z - bob, 3.0 * z, 4.6 * z, 0, 0, Math.PI * 2)
        ctx.fill()

        ctx.fillStyle = '#f3dfc1'
        ctx.beginPath()
        ctx.arc(pt.sx, pt.sy - 9.2 * z - bob, 2.2 * z, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = guest.hatColor
        ctx.fillRect(pt.sx - 2.5 * z, pt.sy - 11.8 * z - bob, 5.0 * z, 1.8 * z)

        if (isPanicking) {
          ctx.fillStyle = '#ef4444'
          ctx.font = `bold ${Math.max(9, Math.round(11 * z))}px Inter, sans-serif`
          ctx.textAlign = 'center'
          ctx.fillText('!', pt.sx, pt.sy - 14.5 * z - bob)
        } else if (guest.sparkleTimer > 0) {
          ctx.fillStyle = `rgba(251, 191, 36, ${Math.min(1, guest.sparkleTimer)})`
          ctx.font = `bold ${Math.max(8, Math.round(9.5 * z))}px JetBrains Mono, monospace`
          ctx.textAlign = 'center'
          ctx.fillText('+$', pt.sx, pt.sy - 14.5 * z - (1.2 - guest.sparkleTimer) * 8 * z)
        }
      }

      // 6. Animated Expedition Steam Airship (HMS Brasswind)
      drawAirship(ctx, curState, originX, originY, z, timeSec, dt, width, puffsRef.current)

      ctx.restore()
      rafId = requestAnimationFrame(renderFrame)
    }

    rafId = requestAnimationFrame(renderFrame)
    return () => {
      cancelAnimationFrame(rafId)
      observer.disconnect()
    }
  }, [])

  const updateGuests = (curState: ParkState, dt: number) => {
    const walkable = curState.tiles.filter((t) => t.kind === 'path' || t.kind === 'gate')
    if (walkable.length === 0) return

    const gateTile = walkable.find((t) => t.kind === 'gate') ?? walkable[0]
    const isPanicking =
      curState.panicDays > 0 ||
      curState.lockdownDays > 0 ||
      curState.lastDailySummary.activeBreaches > 0

    const targetCount = isPanicking ? 0 : Math.max(3, curState.lastDailySummary.visitorCount)

    if (guestsRef.current.length < targetCount && Math.random() < dt * 2.6) {
      const id = guestCounterRef.current++
      const nextSpot = walkable[Math.floor(Math.random() * walkable.length)]
      guestsRef.current.push({
        id,
        gx: gateTile.x + (Math.random() - 0.5) * 0.25,
        gy: gateTile.y + (Math.random() - 0.5) * 0.25,
        tx: nextSpot.x + (Math.random() - 0.5) * 0.35,
        ty: nextSpot.y + (Math.random() - 0.5) * 0.35,
        pauseSec: 0,
        coatColor: GUEST_COATS[id % GUEST_COATS.length],
        hatColor: id % 2 === 0 ? '#1e293b' : '#78350f',
        sparkleTimer: 0,
      })
    }

    const scenicTiles = walkable.filter((t) => {
      const neighbors = [
        getTile(curState, t.x + 1, t.y),
        getTile(curState, t.x - 1, t.y),
        getTile(curState, t.x, t.y + 1),
        getTile(curState, t.x, t.y - 1),
      ]
      return neighbors.some(
        (n) =>
          n?.kind === 'enclosure' &&
          n.enclosureId &&
          curState.enclosures[n.enclosureId]?.tier !== 'Supermax' &&
          curState.enclosures[n.enclosureId]?.creatureId,
      )
    })

    const surviving: GuestAgent[] = []
    for (const g of guestsRef.current) {
      if (g.sparkleTimer > 0) g.sparkleTimer = Math.max(0, g.sparkleTimer - dt)

      if (isPanicking) {
        g.tx = gateTile.x
        g.ty = gateTile.y
        g.pauseSec = 0
      }

      if (g.pauseSec > 0) {
        g.pauseSec -= dt
        surviving.push(g)
        continue
      }

      const dx = g.tx - g.gx
      const dy = g.ty - g.gy
      const dist = Math.hypot(dx, dy)
      const speed = isPanicking ? 2.8 : 0.9

      if (dist < 0.08) {
        if (isPanicking) continue
        if (
          guestsRef.current.length > targetCount &&
          Math.hypot(g.gx - gateTile.x, g.gy - gateTile.y) < 0.8
        ) {
          continue
        }

        const pool = scenicTiles.length > 0 && Math.random() < 0.65 ? scenicTiles : walkable
        const pick = pool[Math.floor(Math.random() * pool.length)]
        g.tx = pick.x + (Math.random() - 0.5) * 0.36
        g.ty = pick.y + (Math.random() - 0.5) * 0.36
        g.pauseSec = 0.6 + Math.random() * 1.4
        if (scenicTiles.includes(pick) && Math.random() < 0.45) {
          g.sparkleTimer = 1.2
        }
      } else {
        g.gx += (dx / dist) * speed * dt
        g.gy += (dy / dist) * speed * dt
      }

      surviving.push(g)
    }
    guestsRef.current = surviving
  }

  const getGridCoordsFromEvent = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    const mx = e.clientX - rect.left
    const my = e.clientY - rect.top
    const cam = cameraRef.current
    const gridTotalH = state.gridSize * TILE_H * cam.zoom
    const originX = rect.width * 0.5 + cam.panX
    const originY = rect.height * 0.5 - gridTotalH * 0.5 + cam.panY
    const { gx, gy } = screenToIso(mx, my, originX, originY, cam.zoom)
    if (gx < 0 || gy < 0 || gx >= state.gridSize || gy >= state.gridSize) return null
    return { x: gx, y: gy }
  }

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origPanX: cameraRef.current.targetPanX,
      origPanY: cameraRef.current.targetPanY,
    }
  }

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.startX
      const dy = e.clientY - dragRef.current.startY
      if (Math.hypot(dx, dy) > 5) {
        dragRef.current.moved = true
        cameraRef.current.targetPanX = dragRef.current.origPanX + dx
        cameraRef.current.targetPanY = dragRef.current.origPanY + dy
      }
    }
    hoverTileRef.current = getGridCoordsFromEvent(e)
  }

  const handleMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const wasMoved = dragRef.current.moved
    dragRef.current.active = false
    if (!wasMoved) {
      const coords = getGridCoordsFromEvent(e)
      if (coords) {
        onTileClick(coords.x, coords.y)
      }
    }
  }

  // Cursor-centered smooth wheel zoom
  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault()
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const mx = e.clientX - rect.left
    const my = e.clientY - rect.top

    const cam = cameraRef.current
    const oldZoom = cam.targetZoom
    const zoomFactor = e.deltaY > 0 ? 0.88 : 1.14
    const nextZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number((oldZoom * zoomFactor).toFixed(3))))
    if (nextZoom === oldZoom) return

    // Keep world point under cursor steady while zooming
    const ratio = nextZoom / oldZoom
    const cx = rect.width * 0.5
    const cy = rect.height * 0.5
    cam.targetPanX = (mx - cx) * (1 - ratio) + cam.targetPanX * ratio
    cam.targetPanY = (my - cy) * (1 - ratio) + cam.targetPanY * ratio
    cam.targetZoom = nextZoom
    setZoomDisplay(Math.round(nextZoom * 100))
  }

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden select-none">
      <canvas
        ref={canvasRef}
        id="park-iso-canvas"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={() => {
          dragRef.current.active = false
          hoverTileRef.current = null
        }}
        onWheel={handleWheel}
        className={`block h-full w-full ${
          tool.mode === 'inspect' ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'
        }`}
      />

      {/* Active Mode Banner */}
      {tool.mode !== 'inspect' && (
        <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2">
          <div className="iron-panel flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold tracking-wide text-amber-200">
            <span className="h-2 w-2 rounded-full bg-amber-400 shadow-[0_0_8px_#f59e0b]" />
            {tool.mode === 'build' && `Placement Mode: Click any grass plot to build ${tool.tier}`}
            {tool.mode === 'path' && 'Walkway Mode: Click empty grass to lay cobblestone ($20)'}
            {tool.mode === 'demolish' && 'Demolish Mode: Click a path or enclosure to salvage'}
          </div>
        </div>
      )}

      {/* Lockdown Alert Banner */}
      {state.lockdownDays > 0 && (
        <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2">
          <div className="flex items-center gap-2 rounded border border-red-500/80 bg-red-950/90 px-4 py-1.5 text-xs font-bold tracking-wider text-red-100 shadow-[0_0_24px_rgba(239,68,68,0.55)]">
            <span className="h-2.5 w-2.5 animate-ping rounded-full bg-red-400" />
            FACILITY LOCKDOWN — SUPERMAX BREACH ({state.lockdownDays}d remaining · Click breached vault to re-contain)
          </div>
        </div>
      )}

      {/* Compact Camera Controls & Legend */}
      <div className="absolute bottom-3 left-3 flex items-center gap-1.5">
        <div className="iron-panel flex items-center gap-1 rounded-md p-1">
          <button
            type="button"
            onClick={() => adjustZoom(-0.22)}
            title="Zoom Out"
            className="iron-btn flex h-7 w-7 items-center justify-center rounded text-amber-200"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span className="font-mono-gauge w-12 text-center text-[11px] text-amber-200/90">
            {zoomDisplay}%
          </span>
          <button
            type="button"
            onClick={() => adjustZoom(0.24)}
            title="Zoom In"
            className="iron-btn flex h-7 w-7 items-center justify-center rounded text-amber-200"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={resetCamera}
            title="Recenter Park"
            className="iron-btn flex h-7 w-7 items-center justify-center rounded text-amber-200"
          >
            <LocateFixed className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="iron-panel hidden items-center gap-3 rounded-md px-3 py-1.5 text-[11px] text-[#c7baa3] xl:flex">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500/80" /> Sanctuary
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-cyan-400/80" /> Research
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-amber-500/90" /> Supermax
          </span>
          <span className="text-[#8e826e]">Drag to pan · Wheel to zoom up close</span>
        </div>
      </div>
    </div>
  )
}

// --- Procedural Isometric Drawing Helpers ---

function drawBaseTile(
  ctx: CanvasRenderingContext2D,
  tile: ParkTile,
  sx: number,
  sy: number,
  tw: number,
  th: number,
  z: number,
  timeSec: number,
) {
  drawDiamond(ctx, sx, sy, tw, th)

  if (tile.kind === 'path' || tile.kind === 'gate') {
    const grad = ctx.createLinearGradient(sx, sy, sx, sy + th)
    grad.addColorStop(0, '#444b54')
    grad.addColorStop(1, '#31373f')
    ctx.fillStyle = grad
    ctx.fill()
    ctx.strokeStyle = 'rgba(196, 152, 74, 0.35)'
    ctx.lineWidth = 1
    ctx.stroke()

    ctx.fillStyle = 'rgba(255, 240, 210, 0.08)'
    for (let i = 0; i < 4; i++) {
      const ox = (seededRand(tile.x * 31 + tile.y * 17 + i) - 0.5) * tw * 0.42
      const oy = th * 0.28 + seededRand(tile.x * 13 + tile.y * 29 + i) * th * 0.44
      ctx.beginPath()
      ctx.ellipse(sx + ox, sy + oy, 6 * z, 2.8 * z, 0, 0, Math.PI * 2)
      ctx.fill()
    }

    if ((tile.x + tile.y) % 3 === 0 && tile.kind === 'path') {
      const lx = sx + tw * 0.34
      const ly = sy + th * 0.44
      ctx.strokeStyle = '#334155'
      ctx.lineWidth = 1.8 * z
      ctx.beginPath()
      ctx.moveTo(lx, ly)
      ctx.lineTo(lx, ly - 18 * z)
      ctx.stroke()

      const flicker = 0.78 + 0.14 * Math.sin(timeSec * 7 + tile.x)
      const glow = ctx.createRadialGradient(lx, ly - 19 * z, 1, lx, ly - 19 * z, 19 * z)
      glow.addColorStop(0, `rgba(253, 224, 71, ${flicker})`)
      glow.addColorStop(0.4, 'rgba(245, 158, 11, 0.25)')
      glow.addColorStop(1, 'rgba(245, 158, 11, 0)')
      ctx.fillStyle = glow
      ctx.beginPath()
      ctx.arc(lx, ly - 19 * z, 19 * z, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = '#fef08a'
      ctx.beginPath()
      ctx.arc(lx, ly - 19 * z, 2.5 * z, 0, Math.PI * 2)
      ctx.fill()
    }
  } else if (tile.kind === 'dock') {
    const grad = ctx.createLinearGradient(sx, sy, sx, sy + th)
    grad.addColorStop(0, '#3a342c')
    grad.addColorStop(1, '#26221c')
    ctx.fillStyle = grad
    ctx.fill()
    ctx.strokeStyle = 'rgba(224, 179, 90, 0.55)'
    ctx.lineWidth = 1.2
    ctx.stroke()
  } else {
    const even = (tile.x + tile.y) % 2 === 0
    const grad = ctx.createLinearGradient(sx, sy, sx, sy + th)
    grad.addColorStop(0, even ? '#26382d' : '#223328')
    grad.addColorStop(1, even ? '#1c2b22' : '#18261d')
    ctx.fillStyle = grad
    ctx.fill()
    ctx.strokeStyle = 'rgba(130, 160, 120, 0.16)'
    ctx.lineWidth = 0.9
    ctx.stroke()
  }
}

function drawMainGate(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  tw: number,
  th: number,
  z: number,
  timeSec: number,
) {
  const cy = sy + th * 0.62
  const leftPillarX = sx - tw * 0.24
  const rightPillarX = sx + tw * 0.24

  ctx.strokeStyle = '#c99a44'
  ctx.lineWidth = 3 * z
  ctx.beginPath()
  ctx.moveTo(leftPillarX, cy)
  ctx.lineTo(leftPillarX, cy - 28 * z)
  ctx.quadraticCurveTo(sx, cy - 44 * z, rightPillarX, cy - 28 * z)
  ctx.lineTo(rightPillarX, cy)
  ctx.stroke()

  for (const px of [leftPillarX, rightPillarX]) {
    const glow = ctx.createRadialGradient(px, cy - 30 * z, 1, px, cy - 30 * z, 18 * z)
    glow.addColorStop(0, `rgba(251,191,36,${0.85 + 0.1 * Math.sin(timeSec * 5)})`)
    glow.addColorStop(1, 'rgba(245,158,11,0)')
    ctx.fillStyle = glow
    ctx.beginPath()
    ctx.arc(px, cy - 30 * z, 18 * z, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.fillStyle = '#e7d7b6'
  ctx.font = `700 ${Math.max(8, Math.round(10 * z))}px Cinzel, serif`
  ctx.textAlign = 'center'
  ctx.fillText('GATE', sx, cy - 36 * z)
}

function drawAirshipDock(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  tw: number,
  th: number,
  z: number,
  timeSec: number,
) {
  const cx = sx
  const cy = sy + th * 0.52

  ctx.strokeStyle = '#d4a34b'
  ctx.lineWidth = 2.4 * z
  ctx.beginPath()
  ctx.ellipse(cx, cy, tw * 0.28, th * 0.28, 0, 0, Math.PI * 2)
  ctx.stroke()

  const pulse = 0.5 + 0.5 * Math.sin(timeSec * 3.5)
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4
    const bx = cx + Math.cos(ang) * tw * 0.28
    const by = cy + Math.sin(ang) * th * 0.28
    ctx.fillStyle = `rgba(34, 211, 238, ${0.45 + 0.5 * pulse})`
    ctx.beginPath()
    ctx.arc(bx, by, 3 * z, 0, Math.PI * 2)
    ctx.fill()
  }

  const mastX = cx - tw * 0.24
  const mastY = cy - th * 0.1
  ctx.strokeStyle = '#b68737'
  ctx.lineWidth = 3 * z
  ctx.beginPath()
  ctx.moveTo(mastX, mastY)
  ctx.lineTo(mastX, mastY - 38 * z)
  ctx.stroke()

  const spin = Math.cos(timeSec * 4) * 9 * z
  ctx.strokeStyle = '#fcd34d'
  ctx.lineWidth = 1.8 * z
  ctx.beginPath()
  ctx.moveTo(mastX - spin, mastY - 35 * z)
  ctx.lineTo(mastX + spin, mastY - 35 * z)
  ctx.stroke()
}

function pickNextCreatureBehavior(mot: CreatureMotion) {
  const roll = Math.random()
  if (roll < 0.26) {
    mot.activity = 'to_food'
    mot.tx = FOOD_TARGET[0] + (Math.random() - 0.5) * 0.04
    mot.ty = FOOD_TARGET[1] + (Math.random() - 0.5) * 0.03
  } else if (roll < 0.5) {
    mot.activity = 'to_water'
    mot.tx = WATER_TARGET[0] + (Math.random() - 0.5) * 0.04
    mot.ty = WATER_TARGET[1] + (Math.random() - 0.5) * 0.03
  } else if (roll < 0.72) {
    mot.activity = 'to_shelter'
    mot.tx = SHELTER_TARGET[0] + (Math.random() - 0.5) * 0.05
    mot.ty = SHELTER_TARGET[1] + (Math.random() - 0.5) * 0.03
  } else {
    mot.activity = 'roaming'
    mot.tx = (Math.random() - 0.5) * 0.34
    mot.ty = (Math.random() - 0.5) * 0.28
    mot.stateTimer = 1.6 + Math.random() * 1.8
  }
}

function drawEnclosure(
  ctx: CanvasRenderingContext2D,
  state: ParkState,
  enc: ParkState['enclosures'][string],
  sx: number,
  sy: number,
  tw: number,
  th: number,
  z: number,
  timeSec: number,
  dt: number,
  isSelected: boolean,
  motions: Record<string, CreatureMotion>,
) {
  const creature = enc.creatureId ? state.creatures[enc.creatureId] ?? null : null
  const metrics = computeEnclosureMetrics(enc, creature, state.lockdownDays > 0)
  const stage = getMaturationStage(enc.agePct)
  const classification = classifyEnclosureHabitat(enc.flora, stage)
  const seed = enc.x * 19 + enc.y * 37 + 5

  // Generous inset habitat ground diamond (90% of larger tile)
  const pad = 0.9
  const iw = tw * pad
  const ih = th * pad
  const isy = sy + th * (1 - pad) * 0.5
  const cx = sx
  const cy = sy + th * 0.52

  // 1. Dynamic habitat floor blending classification biome colors & maturation stage
  drawDiamond(ctx, sx, isy, iw, ih)
  const floorGrad = ctx.createLinearGradient(sx, isy, sx, isy + ih)
  if (stage === 'Sapling' && classification.totalPlants === 0) {
    floorGrad.addColorStop(0, '#5a402c')
    floorGrad.addColorStop(1, '#3b281a')
  } else if (enc.tier === 'Supermax') {
    floorGrad.addColorStop(0, classification.rule.floorColorBottom)
    floorGrad.addColorStop(1, '#12171e')
  } else {
    floorGrad.addColorStop(0, classification.rule.floorColorTop)
    floorGrad.addColorStop(1, classification.rule.floorColorBottom)
  }
  ctx.fillStyle = floorGrad
  ctx.fill()

  // Subtle bare soil clods during Sapling stage
  if (stage === 'Sapling') {
    ctx.fillStyle = 'rgba(46, 30, 18, 0.35)'
    for (let i = 0; i < 6; i++) {
      const ox = (seededRand(seed + i) - 0.5) * iw * 0.45
      const oy = (seededRand(seed + i + 20) - 0.5) * ih * 0.42
      ctx.beginPath()
      ctx.ellipse(cx + ox, cy + oy, 4.5 * z, 2.2 * z, 0, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // Tier atmospheric overlay (Research soft mist / Ancient bioluminescent haze)
  if (stage === 'Ancient' || enc.tier === 'Research') {
    const mistGrad = ctx.createRadialGradient(cx, cy - 3 * z, 4 * z, cx, cy - 3 * z, iw * 0.46)
    const mistAlpha = stage === 'Ancient' ? 0.24 : 0.1
    mistGrad.addColorStop(0, `rgba(34, 211, 238, ${mistAlpha})`)
    mistGrad.addColorStop(1, 'rgba(34, 211, 238, 0)')
    ctx.fillStyle = mistGrad
    ctx.beginPath()
    ctx.ellipse(cx, cy - 3 * z, iw * 0.45, ih * 0.44, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  // 2. Back perimeter walls/fences
  drawEnclosureWallsBack(ctx, enc, sx, sy, tw, th, z, timeSec)

  // Update creature behavior state before drawing props so food/water animations react live
  let mot: CreatureMotion | null = null
  const agitatedOrLow = metrics.isAgitated || enc.integrity < 68 || enc.isBreached
  if (creature) {
    mot = motions[creature.id]
    if (!mot) {
      mot = {
        lx: 0,
        ly: 0.04,
        tx: 0.08,
        ty: -0.02,
        phase: seededRand(seed) * Math.PI * 2,
        activity: 'roaming',
        stateTimer: 1.4,
      }
      motions[creature.id] = mot
    }

    if (agitatedOrLow) {
      // Interrupt calm routines when agitated/breached -> fast pacing
      mot.activity = 'roaming'
      const dx = mot.tx - mot.lx
      const dy = mot.ty - mot.ly
      const dist = Math.hypot(dx, dy)
      if (dist < 0.03) {
        mot.tx = (Math.random() - 0.5) * 0.36
        mot.ty = (Math.random() - 0.5) * 0.3
      } else {
        mot.lx += (dx / dist) * 0.56 * dt
        mot.ly += (dy / dist) * 0.56 * dt
      }
    } else if (mot.activity === 'eating' || mot.activity === 'drinking' || mot.activity === 'resting') {
      mot.stateTimer -= dt
      if (mot.stateTimer <= 0) {
        pickNextCreatureBehavior(mot)
      }
    } else {
      // Walking toward destination
      const dx = mot.tx - mot.lx
      const dy = mot.ty - mot.ly
      const dist = Math.hypot(dx, dy)
      const walkSpeed = 0.2
      if (dist < 0.025) {
        if (mot.activity === 'to_food') {
          mot.activity = 'eating'
          mot.stateTimer = 2.8 + Math.random() * 1.4
        } else if (mot.activity === 'to_water') {
          mot.activity = 'drinking'
          mot.stateTimer = 2.6 + Math.random() * 1.4
        } else if (mot.activity === 'to_shelter') {
          mot.activity = 'resting'
          mot.stateTimer = 3.4 + Math.random() * 2.0
        } else {
          mot.stateTimer -= dt
          if (mot.stateTimer <= 0) {
            pickNextCreatureBehavior(mot)
          }
        }
      } else {
        mot.lx += (dx / dist) * walkSpeed * dt
        mot.ly += (dy / dist) * walkSpeed * dt
      }
    }
  }

  // 3. Interactive Environmental Props (Food Trough, Water Basin, Shelter)
  drawEnclosureInteractiveProps(
    ctx,
    cx,
    cy,
    iw,
    ih,
    z,
    enc.tier,
    timeSec,
    mot?.activity === 'eating',
    mot?.activity === 'drinking',
  )

  // 4. Distinct Planted Flora sorted back-to-front by Y coordinate
  const floraInstances: Array<{ floraId: FloraId; x: number; y: number; slotSeed: number }> = []
  let slotIdx = 0
  const floraEntries = Object.entries(enc.flora ?? {}) as Array<[FloraId, number | undefined]>
  for (const [floraId, rawCount] of floraEntries) {
    const count = Math.max(0, Math.floor(rawCount ?? 0))
    for (let c = 0; c < count; c++) {
      if (slotIdx >= FLORA_SLOTS.length) break
      const [fxOff, fyOff] = FLORA_SLOTS[slotIdx]
      const jitterX = (seededRand(seed + slotIdx * 11) - 0.5) * 0.03
      const jitterY = (seededRand(seed + slotIdx * 23) - 0.5) * 0.025
      floraInstances.push({
        floraId,
        x: cx + (fxOff + jitterX) * iw,
        y: cy + (fyOff + jitterY) * ih,
        slotSeed: seed + slotIdx * 7,
      })
      slotIdx += 1
    }
  }
  floraInstances.sort((a, b) => a.y - b.y)

  // Split flora behind creature vs in front of creature for true 2.5D depth!
  const creatureScreenY = mot ? cy + mot.ly * ih : cy
  for (const item of floraInstances) {
    if (item.y <= creatureScreenY) {
      drawDistinctFlora(ctx, item.floraId, item.x, item.y, z, stage, enc.tier, timeSec, item.slotSeed)
    }
  }

  // 5. Steampunk upgrade props
  if (enc.upgrades.includes('piston_soil_aerators')) {
    const px = cx - iw * 0.34
    const py = cy + ih * 0.04
    const stroke = Math.abs(Math.sin(timeSec * 5.2)) * 6 * z
    ctx.fillStyle = '#b45309'
    ctx.fillRect(px - 3 * z, py - 12 * z, 6 * z, 11 * z)
    ctx.fillStyle = '#fde68a'
    ctx.fillRect(px - 1.5 * z, py - 17 * z + stroke, 3 * z, 7 * z)
  }

  if (enc.upgrades.includes('steam_deterrent_vents')) {
    const vx = cx + iw * 0.34
    const vy = cy + ih * 0.03
    ctx.fillStyle = '#94a3b8'
    ctx.fillRect(vx - 2.5 * z, vy - 9 * z, 5 * z, 9 * z)
    const puff = (timeSec * 1.6) % 1
    ctx.fillStyle = `rgba(226, 232, 240, ${(1 - puff) * 0.55})`
    ctx.beginPath()
    ctx.arc(vx + puff * 6 * z, vy - 11 * z - puff * 12 * z, (2.6 + puff * 5) * z, 0, Math.PI * 2)
    ctx.fill()
  }

  if (enc.upgrades.includes('runic_nullification_pylons')) {
    const pylonOffsets: Array<[number, number]> = [
      [0, -ih * 0.45],
      [iw * 0.45, 0],
      [-iw * 0.45, 0],
    ]
    for (const [ox, oy] of pylonOffsets) {
      const px = cx + ox
      const py = cy + oy
      ctx.fillStyle = '#7c5419'
      ctx.fillRect(px - 2.4 * z, py - 18 * z, 4.8 * z, 18 * z)
      const glow = 0.55 + 0.45 * Math.sin(timeSec * 6)
      ctx.fillStyle = `rgba(34, 211, 238, ${glow})`
      ctx.beginPath()
      ctx.arc(px, py - 20 * z, 3.3 * z, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // 6. Animated Creature Token (or Custom Floating Flame for Wisp!)
  if (creature && mot) {
    const species = getSpeciesById(creature.speciesId)
    const isWisp = creature.speciesId === 'wisp_moth'
    const jitterX = agitatedOrLow ? Math.sin(timeSec * 36 + mot.phase) * 1.9 * z : 0

    let bobY = Math.sin(timeSec * (agitatedOrLow ? 10 : isWisp ? 3.8 : 3.2) + mot.phase) * (isWisp ? 4.2 : 2.6) * z
    if (mot.activity === 'eating') {
      bobY = Math.abs(Math.sin(timeSec * 9.5)) * 3.8 * z
    } else if (mot.activity === 'drinking') {
      bobY = Math.sin(timeSec * 5.2) * 3.2 * z + 1.8 * z
    } else if (mot.activity === 'resting') {
      bobY = Math.sin(timeSec * 1.8) * 1.1 * z + 2.2 * z
    }

    const crX = cx + mot.lx * iw + jitterX
    const crY = cy + mot.ly * ih - 4 * z

    // Pulsing red warning rings when agitated or low integrity
    if (agitatedOrLow) {
      for (let ring = 0; ring < 2; ring++) {
        const p = (timeSec * 1.5 + ring * 0.5) % 1
        ctx.strokeStyle = `rgba(239, 68, 68, ${(1 - p) * 0.9})`
        ctx.lineWidth = 2.4 * z
        ctx.beginPath()
        ctx.ellipse(crX, crY + 4 * z, (13 + p * 22) * z, (7 + p * 12) * z, 0, 0, Math.PI * 2)
        ctx.stroke()
      }
    }

    // Creature ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.44)'
    ctx.beginPath()
    ctx.ellipse(crX, crY + 6 * z, (isWisp ? 7.5 : 11) * z, (isWisp ? 3.5 : 5.5) * z, 0, 0, Math.PI * 2)
    ctx.fill()

    if (isWisp) {
      // Custom procedural floating flame for Lantern Wisp
      drawWispFloatingFlame(ctx, crX, crY - 4 * z + bobY, z, timeSec, mot.phase, agitatedOrLow)
    } else {
      const tokenR = 13.5 * z
      const halo = ctx.createRadialGradient(
        crX,
        crY - 7 * z + bobY,
        2,
        crX,
        crY - 7 * z + bobY,
        tokenR * 1.65,
      )
      halo.addColorStop(0, agitatedOrLow ? 'rgba(239,68,68,0.55)' : `${species.accentColor}66`)
      halo.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = halo
      ctx.beginPath()
      ctx.arc(crX, crY - 7 * z + bobY, tokenR * 1.65, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = enc.isBreached ? '#450a0a' : '#141a22'
      ctx.beginPath()
      ctx.arc(crX, crY - 7 * z + bobY, tokenR, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = agitatedOrLow ? '#ef4444' : species.accentColor
      ctx.lineWidth = 2.2 * z
      ctx.stroke()

      ctx.font = `${Math.round(16 * z)}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(species.icon, crX, crY - 6.2 * z + bobY)
      ctx.textBaseline = 'alphabetic'
    }

    // Activity & alert indicators floating above creature
    if (agitatedOrLow) {
      ctx.fillStyle = '#fca5a5'
      ctx.font = `800 ${Math.max(10, Math.round(12 * z))}px Inter, sans-serif`
      ctx.textAlign = 'center'
      ctx.fillText(enc.isBreached ? 'BREACH!' : '!', crX, crY - 26 * z + bobY)
    } else if (mot.activity === 'eating') {
      const floatUp = Math.sin(timeSec * 5) * 2 * z
      ctx.font = `${Math.max(10, Math.round(11.5 * z))}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`
      ctx.textAlign = 'center'
      ctx.fillText('🍖', crX + 10 * z, crY - 22 * z + floatUp)
    } else if (mot.activity === 'drinking') {
      const floatUp = Math.sin(timeSec * 5) * 2 * z
      ctx.font = `${Math.max(10, Math.round(11.5 * z))}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`
      ctx.textAlign = 'center'
      ctx.fillText('💧', crX + 10 * z, crY - 22 * z + floatUp)
    } else if (mot.activity === 'resting') {
      const drift = (timeSec * 0.7) % 1
      ctx.fillStyle = `rgba(186, 230, 253, ${Math.sin(drift * Math.PI) * 0.95})`
      ctx.font = `700 ${Math.max(9, Math.round(10.5 * z))}px JetBrains Mono, monospace`
      ctx.textAlign = 'center'
      ctx.fillText('zZz', crX + 10 * z, crY - 20 * z - drift * 9 * z)
    }
  }

  // Foreground flora in front of creature
  for (const item of floraInstances) {
    if (item.y > creatureScreenY) {
      drawDistinctFlora(ctx, item.floraId, item.x, item.y, z, stage, enc.tier, timeSec, item.slotSeed)
    }
  }

  // Ancient rising ambient spore particles
  if (stage === 'Ancient') {
    for (let i = 0; i < 8; i++) {
      const progress = (timeSec * 0.36 + seededRand(seed + i * 7)) % 1
      const ox = (seededRand(seed + i * 13) - 0.5) * iw * 0.58 + Math.sin(timeSec * 2 + i) * 3.5 * z
      const oy = (seededRand(seed + i * 19) - 0.5) * ih * 0.42 - progress * 32 * z
      const alpha = Math.sin(progress * Math.PI) * 0.9
      ctx.fillStyle = i % 2 === 0 ? `rgba(103, 232, 249, ${alpha})` : `rgba(252, 211, 77, ${alpha})`
      ctx.beginPath()
      ctx.arc(cx + ox, cy + oy, (1.6 + (i % 2) * 0.7) * z, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // 7. Front enclosure walls/fences
  drawEnclosureWallsFront(ctx, enc, sx, sy, tw, th, z, timeSec)

  // 8. Breach lightning cracks overlay
  if (enc.isBreached) {
    ctx.strokeStyle = `rgba(248, 113, 113, ${0.6 + 0.4 * Math.sin(timeSec * 15)})`
    ctx.lineWidth = 2.4 * z
    ctx.beginPath()
    ctx.moveTo(cx - 18 * z, cy - 14 * z)
    ctx.lineTo(cx - 4 * z, cy - 4 * z)
    ctx.lineTo(cx + 10 * z, cy - 19 * z)
    ctx.lineTo(cx + 20 * z, cy - 2 * z)
    ctx.stroke()
  }

  // 9. Selected highlight diamond + habitat name plate when zoomed in or selected
  if (isSelected) {
    drawDiamond(ctx, sx, sy, tw, th)
    ctx.strokeStyle = '#fbbf24'
    ctx.lineWidth = 2.8 * z
    ctx.stroke()
  }

  if (z >= 1.25 || isSelected) {
    const label = classification.habitatName
    ctx.font = `600 ${Math.max(9, Math.round(9.5 * z))}px Inter, sans-serif`
    const textW = ctx.measureText(label).width
    const pillW = textW + 12 * z
    const pillH = 15 * z
    const px = cx - pillW * 0.5
    const py = sy - 6 * z
    ctx.fillStyle = 'rgba(13, 18, 24, 0.84)'
    ctx.strokeStyle = `${classification.rule.accentColor}99`
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.roundRect(px, py, pillW, pillH, 4 * z)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#f3e8d2'
    ctx.textAlign = 'center'
    ctx.fillText(label, cx, py + 10.8 * z)
  }

  if (enc.integrity < 100 || isSelected) {
    const barW = 56 * z
    const barH = 5.5 * z
    const bx = cx - barW * 0.5
    const by = sy + th - 7 * z
    ctx.fillStyle = 'rgba(10, 14, 20, 0.88)'
    ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2)
    ctx.fillStyle =
      enc.integrity < 35 ? '#ef4444' : enc.integrity < 75 ? '#f59e0b' : '#22d3ee'
    ctx.fillRect(bx, by, barW * (enc.integrity / 100), barH)
  }
}

function drawEnclosureWallsBack(
  ctx: CanvasRenderingContext2D,
  enc: ParkState['enclosures'][string],
  sx: number,
  sy: number,
  tw: number,
  th: number,
  z: number,
  timeSec: number,
) {
  const topX = sx
  const topY = sy + 2 * z
  const leftX = sx - tw * 0.47
  const leftY = sy + th * 0.5
  const rightX = sx + tw * 0.47
  const rightY = sy + th * 0.5

  if (enc.tier === 'Supermax') {
    const h = 23 * z
    ctx.fillStyle = '#1f2937'
    ctx.beginPath()
    ctx.moveTo(leftX, leftY)
    ctx.lineTo(topX, topY)
    ctx.lineTo(topX, topY - h)
    ctx.lineTo(leftX, leftY - h)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = '#92400e'
    ctx.lineWidth = 1.4 * z
    ctx.stroke()

    ctx.fillStyle = '#111827'
    ctx.beginPath()
    ctx.moveTo(topX, topY)
    ctx.lineTo(rightX, rightY)
    ctx.lineTo(rightX, rightY - h)
    ctx.lineTo(topX, topY - h)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    if (enc.integrity >= 99.5 && !enc.isBreached) {
      ctx.strokeStyle = `rgba(34, 211, 238, ${0.4 + 0.25 * Math.sin(timeSec * 4)})`
      ctx.lineWidth = 1.8 * z
      ctx.beginPath()
      ctx.moveTo(leftX, leftY - h)
      ctx.lineTo(topX, topY - h)
      ctx.lineTo(rightX, rightY - h)
      ctx.stroke()
    }
  } else if (enc.tier === 'Research') {
    const h = 15 * z
    ctx.fillStyle = 'rgba(34, 211, 238, 0.14)'
    ctx.beginPath()
    ctx.moveTo(leftX, leftY)
    ctx.lineTo(topX, topY)
    ctx.lineTo(topX, topY - h)
    ctx.lineTo(leftX, leftY - h)
    ctx.closePath()
    ctx.fill()

    ctx.beginPath()
    ctx.moveTo(topX, topY)
    ctx.lineTo(rightX, rightY)
    ctx.lineTo(rightX, rightY - h)
    ctx.lineTo(topX, topY - h)
    ctx.closePath()
    ctx.fill()

    ctx.strokeStyle = '#38bdf8'
    ctx.lineWidth = 1.5 * z
    ctx.beginPath()
    ctx.moveTo(leftX, leftY - h)
    ctx.lineTo(topX, topY - h)
    ctx.lineTo(rightX, rightY - h)
    ctx.stroke()
  } else {
    const h = 9 * z
    ctx.strokeStyle = '#c89b44'
    ctx.lineWidth = 1.6 * z
    ctx.beginPath()
    ctx.moveTo(leftX, leftY - h)
    ctx.lineTo(topX, topY - h)
    ctx.lineTo(rightX, rightY - h)
    ctx.stroke()
  }
}

function drawEnclosureWallsFront(
  ctx: CanvasRenderingContext2D,
  enc: ParkState['enclosures'][string],
  sx: number,
  sy: number,
  tw: number,
  th: number,
  z: number,
  timeSec: number,
) {
  const leftX = sx - tw * 0.47
  const leftY = sy + th * 0.5
  const rightX = sx + tw * 0.47
  const rightY = sy + th * 0.5
  const botX = sx
  const botY = sy + th - 2 * z

  if (enc.tier === 'Supermax') {
    const h = 16 * z
    ctx.fillStyle = 'rgba(26, 33, 44, 0.84)'
    ctx.beginPath()
    ctx.moveTo(leftX, leftY)
    ctx.lineTo(botX, botY)
    ctx.lineTo(botX, botY - h)
    ctx.lineTo(leftX, leftY - h)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = enc.isBreached ? '#ef4444' : '#b45309'
    ctx.lineWidth = 1.6 * z
    ctx.stroke()

    ctx.fillStyle = 'rgba(17, 24, 34, 0.88)'
    ctx.beginPath()
    ctx.moveTo(botX, botY)
    ctx.lineTo(rightX, rightY)
    ctx.lineTo(rightX, rightY - h)
    ctx.lineTo(botX, botY - h)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    const alarmOn = enc.isBreached || enc.integrity < 65
    ctx.fillStyle = alarmOn
      ? `rgba(239, 68, 68, ${0.4 + 0.6 * Math.abs(Math.sin(timeSec * 8))})`
      : '#22d3ee'
    ctx.beginPath()
    ctx.arc(botX, botY - h - 2.5 * z, 3.2 * z, 0, Math.PI * 2)
    ctx.fill()
  } else if (enc.tier === 'Research') {
    const h = 11 * z
    ctx.fillStyle = 'rgba(34, 211, 238, 0.11)'
    ctx.beginPath()
    ctx.moveTo(leftX, leftY)
    ctx.lineTo(botX, botY)
    ctx.lineTo(botX, botY - h)
    ctx.lineTo(leftX, leftY - h)
    ctx.closePath()
    ctx.fill()

    ctx.beginPath()
    ctx.moveTo(botX, botY)
    ctx.lineTo(rightX, rightY)
    ctx.lineTo(rightX, rightY - h)
    ctx.lineTo(botX, botY - h)
    ctx.closePath()
    ctx.fill()

    ctx.strokeStyle = '#67e8f9'
    ctx.lineWidth = 1.4 * z
    ctx.beginPath()
    ctx.moveTo(leftX, leftY - h)
    ctx.lineTo(botX, botY - h)
    ctx.lineTo(rightX, rightY - h)
    ctx.stroke()
  } else {
    const h = 8.5 * z
    ctx.strokeStyle = '#d4a34b'
    ctx.lineWidth = 1.6 * z
    ctx.beginPath()
    ctx.moveTo(leftX, leftY - h)
    ctx.lineTo(botX, botY - h)
    ctx.lineTo(rightX, rightY - h)
    ctx.stroke()
    for (const [px, py] of [
      [leftX, leftY],
      [botX, botY],
      [rightX, rightY],
    ]) {
      ctx.beginPath()
      ctx.moveTo(px, py)
      ctx.lineTo(px, py - h - 2.5 * z)
      ctx.stroke()
    }
  }
}

function drawHoverOverlay(
  ctx: CanvasRenderingContext2D,
  tool: BuildTool,
  tile: ParkTile,
  sx: number,
  sy: number,
  tw: number,
  th: number,
  z: number,
) {
  let valid = true
  let color = 'rgba(251, 191, 36, 0.85)'
  let fill = 'rgba(251, 191, 36, 0.14)'

  if (tool.mode === 'build' || tool.mode === 'path') {
    valid = tile.kind === 'empty'
    color = valid ? 'rgba(52, 211, 153, 0.95)' : 'rgba(239, 68, 68, 0.9)'
    fill = valid ? 'rgba(52, 211, 153, 0.18)' : 'rgba(239, 68, 68, 0.2)'
  } else if (tool.mode === 'demolish') {
    valid = tile.kind === 'path' || tile.kind === 'enclosure'
    color = valid ? 'rgba(248, 113, 113, 0.95)' : 'rgba(148, 163, 184, 0.5)'
    fill = valid ? 'rgba(239, 68, 68, 0.22)' : 'rgba(148, 163, 184, 0.08)'
  }

  drawDiamond(ctx, sx, sy, tw, th)
  ctx.fillStyle = fill
  ctx.fill()
  ctx.strokeStyle = color
  ctx.lineWidth = 2.2 * z
  ctx.stroke()
}

function drawAirship(
  ctx: CanvasRenderingContext2D,
  state: ParkState,
  originX: number,
  originY: number,
  z: number,
  timeSec: number,
  dt: number,
  canvasWidth: number,
  puffs: AirshipPuff[],
) {
  const dockPt = isoToScreen(0.5, 3.5, originX, originY, z)
  let ax = dockPt.sx - 8 * z
  let ay = dockPt.sy - 56 * z + Math.sin(timeSec * 2.1) * 5 * z
  let facing = 1
  let scale = z * 1.15

  const exp = state.activeExpedition
  if (exp) {
    const frac = Math.min(1, (exp.progressDays + state.dayProgress) / exp.durationDays)
    if (frac < 0.35) {
      const t = frac / 0.35
      const ease = t * t * (3 - 2 * t)
      ax = dockPt.sx - 8 * z + ease * (canvasWidth * 0.55)
      ay = dockPt.sy - 56 * z - ease * 155 * z + Math.sin(timeSec * 4) * 3.5 * z
      facing = 1
    } else if (frac < 0.65) {
      const t = (frac - 0.35) / 0.3
      ax = canvasWidth * 0.78 - t * 110 * z
      ay = Math.max(58, originY - 34 * z) + Math.sin(timeSec * 3) * 4 * z
      facing = -1
      scale = z * 0.82
    } else {
      const t = (frac - 0.65) / 0.35
      const ease = t * t * (3 - 2 * t)
      const startX = dockPt.sx + canvasWidth * 0.48
      const startY = dockPt.sy - 185 * z
      ax = startX + (dockPt.sx - 8 * z - startX) * ease
      ay = startY + (dockPt.sy - 56 * z - startY) * ease + Math.sin(timeSec * 3) * 3 * z
      facing = -1
    }

    if (Math.random() < dt * 11) {
      puffs.push({
        x: ax - facing * 26 * scale,
        y: ay + 8 * scale,
        vx: -facing * (14 + Math.random() * 12),
        vy: -8 - Math.random() * 6,
        life: 0,
        maxLife: 1.1,
        radius: 3.8 * scale,
      })
    }
  }

  for (let i = puffs.length - 1; i >= 0; i--) {
    const p = puffs[i]
    p.life += dt
    if (p.life >= p.maxLife) {
      puffs.splice(i, 1)
      continue
    }
    p.x += p.vx * dt
    p.y += p.vy * dt
    const alpha = (1 - p.life / p.maxLife) * 0.45
    ctx.fillStyle = `rgba(226, 232, 240, ${alpha})`
    ctx.beginPath()
    ctx.arc(p.x, p.y, p.radius * (1 + p.life * 1.4), 0, Math.PI * 2)
    ctx.fill()
  }

  if (
    !exp ||
    (exp.progressDays + state.dayProgress) / exp.durationDays > 0.78 ||
    (exp.progressDays + state.dayProgress) / exp.durationDays < 0.2
  ) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)'
    ctx.beginPath()
    ctx.ellipse(dockPt.sx, dockPt.sy, 26 * z, 11 * z, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.save()
  ctx.translate(ax, ay)
  ctx.scale(facing * scale, scale)

  ctx.fillStyle = '#92400e'
  ctx.beginPath()
  ctx.moveTo(-22, -2)
  ctx.lineTo(-33, -12)
  ctx.lineTo(-28, 0)
  ctx.lineTo(-33, 10)
  ctx.lineTo(-22, 3)
  ctx.closePath()
  ctx.fill()

  const envGrad = ctx.createLinearGradient(0, -16, 0, 12)
  envGrad.addColorStop(0, '#efe3c6')
  envGrad.addColorStop(0.55, '#c9ab78')
  envGrad.addColorStop(1, '#7c5d33')
  ctx.fillStyle = envGrad
  ctx.beginPath()
  ctx.ellipse(0, -2, 28, 13.5, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#d4a34b'
  ctx.lineWidth = 1.4
  ctx.stroke()

  ctx.strokeStyle = 'rgba(120, 74, 20, 0.65)'
  ctx.beginPath()
  ctx.moveTo(-25, -2)
  ctx.lineTo(25, -2)
  ctx.stroke()
  ctx.fillStyle = '#eab308'
  ctx.beginPath()
  ctx.arc(26, -2, 3, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = 'rgba(214, 184, 128, 0.7)'
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.moveTo(-10, 9)
  ctx.lineTo(-8, 16)
  ctx.moveTo(10, 9)
  ctx.lineTo(8, 16)
  ctx.stroke()

  ctx.fillStyle = '#3b2414'
  ctx.strokeStyle = '#d4a34b'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.roundRect(-12, 15, 24, 8, 3)
  ctx.fill()
  ctx.stroke()

  ctx.fillStyle = '#fde047'
  for (const px of [-6, 0, 6]) {
    ctx.beginPath()
    ctx.arc(px, 19, 1.5, 0, Math.PI * 2)
    ctx.fill()
  }

  const propLen = 3 + Math.abs(Math.sin(timeSec * (exp ? 28 : 8))) * 5
  ctx.strokeStyle = '#e2e8f0'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(-14, 19 - propLen)
  ctx.lineTo(-14, 19 + propLen)
  ctx.stroke()

  ctx.restore()
}
