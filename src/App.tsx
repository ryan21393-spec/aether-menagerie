import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Compass, Dna, Hammer, ScrollText, Search } from 'lucide-react'
import type { FloraId } from './data'
import {
  addFloraToEnclosure,
  adoptSpecies,
  advanceMultipleDays,
  advanceSimulationTime,
  applySoilCoreToEnclosure,
  assignCreatureToEnclosure,
  buildEnclosureAt,
  buildPathAt,
  clearParkState,
  demolishTileAt,
  dispatchExpedition,
  getTile,
  installUpgradeOnEnclosure,
  loadParkState,
  removeFloraFromEnclosure,
  repairEnclosure,
  saveParkState,
  synthesizeCreatures,
  type ExpeditionZoneId,
  type ParkState,
  type SimulationSpeed,
} from './sim'
import { BuildPanel } from './components/BuildPanel'
import { ExpeditionPanel } from './components/ExpeditionPanel'
import { InspectorPanel } from './components/InspectorPanel'
import {
  IsoParkCanvas,
  type BuildTool,
  type CameraFocusRequest,
} from './components/IsoParkCanvas'
import { MusicPlayerWidget } from './components/MusicPlayerWidget'
import { SynthesisPanel } from './components/SynthesisPanel'
import { TopControlBar } from './components/TopControlBar'
import { Ue5ExportModal } from './components/Ue5ExportModal'

type SideTab = 'build' | 'expedition' | 'synthesis' | 'inspector'

const TABS: Array<{ id: SideTab; label: string; icon: React.ReactNode }> = [
  { id: 'build', label: 'Build', icon: <Hammer className="h-3.5 w-3.5" /> },
  { id: 'expedition', label: 'Expedition', icon: <Compass className="h-3.5 w-3.5" /> },
  { id: 'synthesis', label: 'Synthesis', icon: <Dna className="h-3.5 w-3.5" /> },
  { id: 'inspector', label: 'Inspector', icon: <Search className="h-3.5 w-3.5" /> },
]

export function App() {
  const [state, setState] = useState<ParkState>(() => loadParkState())
  const [speed, setSpeed] = useState<SimulationSpeed>(1)
  const [activeTab, setActiveTab] = useState<SideTab>('inspector')
  const [tool, setTool] = useState<BuildTool>({ mode: 'inspect' })
  const [selectedEnclosureId, setSelectedEnclosureId] = useState<string | null>(() => {
    const initial = loadParkState()
    return Object.keys(initial.enclosures)[0] ?? null
  })
  const [focusRequest, setFocusRequest] = useState<CameraFocusRequest | null>(null)
  const [toast, setToast] = useState<{ text: string; tone: 'info' | 'error' } | null>(null)
  const [showUe5Modal, setShowUe5Modal] = useState(false)

  const toastTimerRef = useRef<number | null>(null)
  const showToast = useCallback((text: string, tone: 'info' | 'error' = 'info') => {
    setToast({ text, tone })
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200)
  }, [])

  // Debounced persistence to localStorage
  useEffect(() => {
    const handle = window.setTimeout(() => saveParkState(state), 250)
    return () => window.clearTimeout(handle)
  }, [state])

  // Real-time simulation heartbeat
  useEffect(() => {
    if (speed === 0) return
    let last = performance.now()
    const timer = window.setInterval(() => {
      const now = performance.now()
      const dt = Math.min(0.25, (now - last) / 1000)
      last = now
      setState((prev) => advanceSimulationTime(prev, dt, speed))
    }, 100)
    return () => window.clearInterval(timer)
  }, [speed])

  const handleTileClick = useCallback(
    (x: number, y: number) => {
      if (tool.mode === 'build') {
        const res = buildEnclosureAt(state, x, y, tool.tier)
        if (res.error) {
          showToast(res.error, 'error')
          return
        }
        setState(res.state)
        if (res.enclosureId) {
          setSelectedEnclosureId(res.enclosureId)
          setActiveTab('inspector')
          setTool({ mode: 'inspect' })
          showToast(`Built ${tool.tier} enclosure at (${x}, ${y}) — Sapling 0%.`)
        }
        return
      }

      if (tool.mode === 'path') {
        const res = buildPathAt(state, x, y)
        if (res.error) {
          showToast(res.error, 'error')
          return
        }
        setState(res.state)
        return
      }

      if (tool.mode === 'demolish') {
        const res = demolishTileAt(state, x, y)
        if (res.error) {
          showToast(res.error, 'error')
          return
        }
        setState(res.state)
        if (selectedEnclosureId && !res.state.enclosures[selectedEnclosureId]) {
          setSelectedEnclosureId(Object.keys(res.state.enclosures)[0] ?? null)
        }
        showToast('Salvaged structure.')
        return
      }

      const tile = getTile(state, x, y)
      if (tile?.kind === 'enclosure' && tile.enclosureId) {
        setSelectedEnclosureId(tile.enclosureId)
        setActiveTab('inspector')
      } else if (tile?.kind === 'dock') {
        setActiveTab('expedition')
      }
    },
    [tool, state, selectedEnclosureId, showToast],
  )

  const handleJumpTenDays = () => {
    setState((prev) => advanceMultipleDays(prev, 10))
    showToast('Simulated +10 in-game days.')
  }

  const handleResetPark = () => {
    const fresh = clearParkState()
    setState(fresh)
    setSelectedEnclosureId(Object.keys(fresh.enclosures)[0] ?? null)
    setTool({ mode: 'inspect' })
    setSpeed(1)
    showToast('Park reset to initial charter state.')
  }

  const handleSelectTool = (nextTool: BuildTool) => {
    setTool(nextTool)
  }

  const handleSelectEnclosure = (id: string) => {
    setSelectedEnclosureId(id)
    setActiveTab('inspector')
    setTool({ mode: 'inspect' })
  }

  const handleFocusEnclosure = (x: number, y: number) => {
    setFocusRequest({ x, y, nonce: Date.now() })
  }

  const handleAssignCreature = (creatureId: string, enclosureId: string | null) => {
    const res = assignCreatureToEnclosure(state, creatureId, enclosureId)
    if (res.error) {
      showToast(res.error, 'error')
      return
    }
    setState(res.state)
  }

  const handleApplySoilCore = (enclosureId: string) => {
    const res = applySoilCoreToEnclosure(state, enclosureId)
    if (res.error) {
      showToast(res.error, 'error')
      return
    }
    setState(res.state)
    showToast('Soil Core applied: +25% habitat maturation!')
  }

  const handleAddFlora = (enclosureId: string, floraId: FloraId) => {
    const res = addFloraToEnclosure(state, enclosureId, floraId)
    if (res.error) {
      showToast(res.error, 'error')
      return
    }
    setState(res.state)
  }

  const handleRemoveFlora = (enclosureId: string, floraId: FloraId) => {
    const res = removeFloraFromEnclosure(state, enclosureId, floraId)
    if (res.error) {
      showToast(res.error, 'error')
      return
    }
    setState(res.state)
  }

  const handleInstallUpgrade = (enclosureId: string, upgradeId: string) => {
    const res = installUpgradeOnEnclosure(state, enclosureId, upgradeId)
    if (res.error) {
      showToast(res.error, 'error')
      return
    }
    setState(res.state)
    showToast('Arcanepunk upgrade installed.')
  }

  const handleRepairEnclosure = (enclosureId: string) => {
    const res = repairEnclosure(state, enclosureId)
    if (res.error) {
      showToast(res.error, 'error')
      return
    }
    setState(res.state)
    showToast('Containment integrity restored to 100%.')
  }

  const handleAdoptSpecies = (speciesId: string) => {
    const res = adoptSpecies(state, speciesId)
    if (res.error) {
      showToast(res.error, 'error')
      return
    }
    setState(res.state)
    showToast('Specimen adopted into Holding Bay.')
  }

  const handleDispatchExpedition = (zoneId: ExpeditionZoneId) => {
    const res = dispatchExpedition(state, zoneId)
    if (res.error) {
      showToast(res.error, 'error')
      return
    }
    setState(res.state)
    showToast('HMS Brasswind departed on expedition!')
  }

  const handleSynthesize = (parentAId: string, parentBId: string) => {
    const res = synthesizeCreatures(state, parentAId, parentBId)
    if (res.error) {
      showToast(res.error, 'error')
      return
    }
    setState(res.state)
    showToast('Arcane Synthesis complete! Check Holding Bay or Inspector.')
  }

  const latestLogs = state.logs.slice(0, 3)

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#0e1217]">
      {/* Top Steampunk Control Bar */}
      <TopControlBar
        state={state}
        speed={speed}
        onSetSpeed={setSpeed}
        onJumpTenDays={handleJumpTenDays}
        onResetPark={handleResetPark}
        onOpenUe5Export={() => setShowUe5Modal(true)}
      />

      {/* Main Workspace: Isometric Canvas + Right Tabbed Inspector */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Left / Center: Live 2.5D Isometric Park Canvas */}
        <main className="relative min-w-0 flex-1">
          <IsoParkCanvas
            state={state}
            tool={tool}
            selectedEnclosureId={selectedEnclosureId}
            focusRequest={focusRequest}
            onTileClick={handleTileClick}
          />

          {/* Top-Left Compact Folder-Based Steampunk Music Player */}
          <div className="pointer-events-none absolute top-3 left-3 z-20 w-[296px] max-w-[calc(100%-24px)]">
            <MusicPlayerWidget />
          </div>

          {/* Subtle Action Feedback Toast */}
          {toast && (
            <div className="pointer-events-none absolute top-3 right-3 z-30">
              <div
                className={`rounded-md border px-3.5 py-2 text-xs font-semibold shadow-xl ${
                  toast.tone === 'error'
                    ? 'border-red-500/70 bg-red-950/92 text-red-100'
                    : 'border-amber-400/70 bg-[#18212b]/95 text-amber-100'
                }`}
              >
                {toast.text}
              </div>
            </div>
          )}

          {/* Compact Bottom-Right Park Chronicle Ticker */}
          <div className="pointer-events-none absolute right-3 bottom-3 hidden w-[360px] max-w-[44%] lg:block">
            <div className="iron-panel rounded-md px-2.5 py-2">
              <div className="mb-1 flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-amber-300/90 uppercase">
                <ScrollText className="h-3 w-3" />
                Park Chronicle
              </div>
              <div className="flex flex-col gap-0.5 text-[11px] leading-snug">
                {latestLogs.map((entry) => (
                  <div
                    key={entry.id}
                    className={`truncate ${
                      entry.severity === 'danger'
                        ? 'font-semibold text-red-300'
                        : entry.severity === 'warning'
                          ? 'text-amber-300'
                          : entry.severity === 'success'
                            ? 'text-emerald-300'
                            : 'text-[#c9bba3]'
                    }`}
                  >
                    <span className="font-mono-gauge mr-1.5 text-[10px] text-[#8d816d]">
                      D{entry.day}
                    </span>
                    {entry.message}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </main>

        {/* Right Steampunk Tabbed Command Console */}
        <aside className="iron-panel z-10 flex w-[356px] shrink-0 flex-col border-y-0 border-r-0 sm:w-[378px]">
          {/* 4 Tab Buttons */}
          <nav
            aria-label="Park management panels"
            className="grid grid-cols-4 border-b border-[#b68737]/40 bg-[#10151c]"
          >
            {TABS.map((tab) => {
              const active = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  id={`tab-${tab.id}`}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id)
                    if (tab.id !== 'build') setTool({ mode: 'inspect' })
                  }}
                  className={`flex flex-col items-center justify-center gap-1 border-b-2 py-2.5 text-[11px] font-semibold transition ${
                    active
                      ? 'border-amber-400 bg-[#1b2430] text-amber-200 shadow-[inset_0_-12px_18px_rgba(245,158,11,0.12)]'
                      : 'border-transparent text-[#9d907a] hover:bg-white/5 hover:text-[#e6dac4]'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </nav>

          {/* Scrollable Active Tab Content */}
          <div className="flex-1 overflow-y-auto p-3.5">
            {activeTab === 'build' && (
              <BuildPanel
                state={state}
                tool={tool}
                onSelectTool={handleSelectTool}
                onSelectEnclosure={handleSelectEnclosure}
              />
            )}
            {activeTab === 'expedition' && (
              <ExpeditionPanel
                state={state}
                onDispatchExpedition={handleDispatchExpedition}
                onAdoptSpecies={handleAdoptSpecies}
              />
            )}
            {activeTab === 'synthesis' && (
              <SynthesisPanel state={state} onSynthesize={handleSynthesize} />
            )}
            {activeTab === 'inspector' && (
              <InspectorPanel
                state={state}
                selectedEnclosureId={selectedEnclosureId}
                onSelectEnclosure={handleSelectEnclosure}
                onFocusEnclosure={handleFocusEnclosure}
                onAssignCreature={handleAssignCreature}
                onApplySoilCore={handleApplySoilCore}
                onAddFlora={handleAddFlora}
                onRemoveFlora={handleRemoveFlora}
                onInstallUpgrade={handleInstallUpgrade}
                onRepairEnclosure={handleRepairEnclosure}
              />
            )}
          </div>
        </aside>
      </div>

      {showUe5Modal && <Ue5ExportModal onClose={() => setShowUe5Modal(false)} />}
    </div>
  )
}

export default App
