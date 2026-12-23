import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  BookOpen,
  Compass,
  Dna,
  Gift,
  Hammer,
  ScrollText,
  Search,
  Swords,
  Theater,
  X,
} from 'lucide-react'
import { getUiCopy, TUTORIAL_TASKS_TABLE, type FloraId, type WeatherId } from './data'
import {
  addFloraToEnclosure,
  adoptSpecies,
  advanceMultipleDays,
  advanceSimulationTime,
  applySoilCoreToEnclosure,
  assignCreatureToEnclosure,
  buildEnclosureAt,
  buildPathAt,
  buildStructureAt,
  clearParkState,
  collectExpeditionNode,
  craftAutomaton,
  demolishTileAt,
  dispatchExpedition,
  equipHolidaySkin,
  getTile,
  installUpgradeOnEnclosure,
  loadParkState,
  moveExpeditionRover,
  openGiftBox,
  placeHolidayDecorationAt,
  recallExpeditionNow,
  recordArenaMatchResult,
  removeFloraFromEnclosure,
  repairEnclosure,
  resolveRivalChallenge,
  runShowExhibit,
  saveParkState,
  studyRivalBroadcast,
  synthesizeCreatures,
  triggerSantaVisitNow,
  triggerTutorialCheck,
  updateParkSettings,
  type ExpeditionZoneId,
  type ParkSettings,
  type ParkState,
  type SimulationSpeed,
  type SynthesisOptions,
} from './sim'
import { audioBus } from './systems/audioBus'
import { ArenaPanel } from './components/ArenaPanel'
import { BestiaryPanel } from './components/BestiaryPanel'
import { BroadcastModal } from './components/BroadcastModal'
import { BuildPanel } from './components/BuildPanel'
import { DevCreatureEditorModal } from './components/DevCreatureEditorModal'
import { ExpeditionMapView } from './components/ExpeditionMapView'
import { ExpeditionPanel } from './components/ExpeditionPanel'
import { InspectorPanel } from './components/InspectorPanel'
import {
  IsoParkCanvas,
  type BuildTool,
  type CameraFocusRequest,
} from './components/IsoParkCanvas'
import { ManualModal } from './components/ManualModal'
import { MusicPlayerWidget } from './components/MusicPlayerWidget'
import { SettingsModal } from './components/SettingsModal'
import { ShowsPanel } from './components/ShowsPanel'
import { SynthesisPanel } from './components/SynthesisPanel'
import { TopControlBar } from './components/TopControlBar'
import { TutorialWidget } from './components/TutorialWidget'
import { Ue5ExportModal } from './components/Ue5ExportModal'

type SideTab =
  | 'build'
  | 'inspector'
  | 'expedition'
  | 'synthesis'
  | 'arena'
  | 'shows'
  | 'bestiary'

const TABS: Array<{ id: SideTab; label: string; icon: React.ReactNode }> = [
  { id: 'build', label: 'Build', icon: <Hammer className="h-3.5 w-3.5" /> },
  { id: 'inspector', label: 'Inspect', icon: <Search className="h-3.5 w-3.5" /> },
  { id: 'expedition', label: 'Exped.', icon: <Compass className="h-3.5 w-3.5" /> },
  { id: 'synthesis', label: 'Lab', icon: <Dna className="h-3.5 w-3.5" /> },
  { id: 'arena', label: 'Arena', icon: <Swords className="h-3.5 w-3.5" /> },
  { id: 'shows', label: 'Shows', icon: <Theater className="h-3.5 w-3.5" /> },
  { id: 'bestiary', label: 'Bestiary', icon: <BookOpen className="h-3.5 w-3.5" /> },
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

  // Modals & Overlays
  const [showUe5Modal, setShowUe5Modal] = useState(false)
  const [showSettingsModal, setShowSettingsModal] = useState(false)
  const [showDevEditor, setShowDevEditor] = useState(false)
  const [showBroadcasts, setShowBroadcasts] = useState(false)
  const [manualSection, setManualSection] = useState<string | null>(null)
  const [showExpeditionMap, setShowExpeditionMap] = useState(false)
  const [giftPopup, setGiftPopup] = useState<{ title: string; detail: string } | null>(null)
  const [, setDevRevision] = useState(0)

  const toastTimerRef = useRef<number | null>(null)
  const showToast = useCallback((text: string, tone: 'info' | 'error' = 'info') => {
    setToast({ text, tone })
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3500)
  }, [])

  const copy = useCallback(
    (key: string, vars?: Record<string, string | number>) =>
      getUiCopy(key, state.settings.sarcasticTone, vars),
    [state.settings.sarcasticTone],
  )

  const maybeCompleteTutorial = useCallback(
    (nextState: ParkState, triggerKey: string): ParkState => {
      const check = triggerTutorialCheck(nextState, triggerKey)
      if (check.completedTask) {
        audioBus.playFanfare(check.completedTask.id)
        showToast(
          getUiCopy('toast_task_complete', check.state.settings.sarcasticTone, {
            title: check.completedTask.title,
            cash: check.completedTask.rewardCash,
            rp: check.completedTask.rewardResearch,
          }),
        )
      }
      return check.state
    },
    [showToast],
  )

  // Debounced persistence to localStorage
  useEffect(() => {
    const handle = window.setTimeout(() => saveParkState(state), 250)
    return () => window.clearTimeout(handle)
  }, [state])

  // Real-time simulation heartbeat (30-min day/night cycle, weather, Santa timer, expeditions)
  useEffect(() => {
    if (speed === 0) return
    let last = performance.now()
    const timer = window.setInterval(() => {
      const now = performance.now()
      const dt = Math.min(0.25, (now - last) / 1000)
      last = now
      setState((prev) => {
        const res = advanceSimulationTime(prev, dt, speed)
        if (res.santaArrived) {
          audioBus.playFanfare('santa')
          showToast(getUiCopy('toast_santa_visit', res.state.settings.sarcasticTone))
        }
        if (res.expeditionReturned) {
          audioBus.playFanfare('expedition')
        }
        return res.state
      })
    }, 100)
    return () => window.clearInterval(timer)
  }, [speed, showToast])

  const handleTileClick = useCallback(
    (x: number, y: number) => {
      if (tool.mode === 'build') {
        const res = buildEnclosureAt(state, x, y, tool.tier)
        if (res.error) {
          showToast(res.error, 'error')
          return
        }
        const next = maybeCompleteTutorial(res.state, 'inspect_or_build_enclosure')
        setState(next)
        if (res.enclosureId) {
          setSelectedEnclosureId(res.enclosureId)
          setActiveTab('inspector')
          setTool({ mode: 'inspect' })
          showToast(copy('toast_built_enclosure', { tier: tool.tier, x, y }))
        }
        return
      }

      if (tool.mode === 'structure') {
        const res = buildStructureAt(state, x, y, tool.kind)
        if (res.error) {
          showToast(res.error, 'error')
          return
        }
        setState(res.state)
        setTool({ mode: 'inspect' })
        setActiveTab(tool.kind === 'arena' ? 'arena' : 'shows')
        showToast(
          copy('toast_built_structure', {
            name: tool.kind === 'arena' ? 'Training Arena' : 'Show Amphitheater',
            x,
            y,
          }),
        )
        return
      }

      if (tool.mode === 'holiday_decor') {
        const res = placeHolidayDecorationAt(state, x, y, tool.decorationId)
        if (res.error) {
          showToast(res.error, 'error')
          return
        }
        setState(res.state)
        if ((res.state.holidayDecorInventory[tool.decorationId] ?? 0) <= 0) {
          setTool({ mode: 'inspect' })
        }
        showToast('Placed festive holiday decoration!')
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
        setState((prev) => maybeCompleteTutorial(prev, 'inspect_or_build_enclosure'))
      } else if (tile?.kind === 'dock') {
        if (state.activeExpedition) setShowExpeditionMap(true)
        else setActiveTab('expedition')
      } else if (tile?.kind === 'arena') {
        setActiveTab('arena')
      } else if (tile?.kind === 'amphitheater') {
        setActiveTab('shows')
      }
    },
    [tool, state, selectedEnclosureId, showToast, copy, maybeCompleteTutorial],
  )

  const handleGiftClick = useCallback(
    (giftId: string) => {
      const res = openGiftBox(state, giftId)
      setState(res.state)
      audioBus.playFanfare('gift')
      setGiftPopup({ title: res.rewardTitle, detail: res.rewardDetail })
      showToast(copy('toast_gift_opened', { reward: res.rewardTitle }))
    },
    [state, showToast, copy],
  )

  const handleJumpTenDays = () => {
    setState((prev) => advanceMultipleDays(prev, 10))
    showToast(copy('toast_jump_days'))
  }

  const handleResetPark = () => {
    const fresh = clearParkState()
    setState(fresh)
    setSelectedEnclosureId(Object.keys(fresh.enclosures)[0] ?? null)
    setTool({ mode: 'inspect' })
    setSpeed(1)
    showToast(copy('toast_reset_park'))
  }

  const handleUpdateSettings = (patch: Partial<ParkSettings>) => {
    setState((prev) => updateParkSettings(prev, patch))
  }

  const handleToggleChristmas = () => {
    setState((prev) => {
      const enabled = !prev.settings.christmasEnabled
      return updateParkSettings(prev, { christmasEnabled: enabled })
    })
  }

  const handleChangeWeather = (w: WeatherId | 'auto') => {
    handleUpdateSettings({ weatherOverride: w })
  }

  const handleOpenManual = (sectionId?: string) => {
    setManualSection(sectionId ?? 'basics')
    setState((prev) => maybeCompleteTutorial(prev, 'open_bestiary_or_manual'))
  }

  const handleOpenBroadcasts = () => {
    setShowBroadcasts(true)
    setState((prev) => ({ ...prev, unreadBroadcasts: 0 }))
  }

  const handleAssignCreature = (creatureId: string, enclosureId: string | null) => {
    const res = assignCreatureToEnclosure(state, creatureId, enclosureId)
    if (res.error) {
      showToast(res.error, 'error')
      return
    }
    setState(maybeCompleteTutorial(res.state, 'adopt_or_place_creature'))
  }

  const handleApplySoilCore = (enclosureId: string) => {
    const res = applySoilCoreToEnclosure(state, enclosureId)
    if (res.error) {
      showToast(res.error, 'error')
      return
    }
    setState(res.state)
    showToast(copy('toast_soil_core'))
  }

  const handleAddFlora = (enclosureId: string, floraId: FloraId) => {
    const res = addFloraToEnclosure(state, enclosureId, floraId)
    if (res.error) {
      showToast(res.error, 'error')
      return
    }
    setState(maybeCompleteTutorial(res.state, 'plant_flora'))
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
    showToast(copy('toast_upgrade_installed'))
  }

  const handleRepairEnclosure = (enclosureId: string) => {
    const res = repairEnclosure(state, enclosureId)
    if (res.error) {
      showToast(res.error, 'error')
      return
    }
    setState(res.state)
    showToast(copy('toast_repaired'))
  }

  const handleAdoptSpecies = (speciesId: string) => {
    const res = adoptSpecies(state, speciesId)
    if (res.error) {
      showToast(res.error, 'error')
      return
    }
    audioBus.playFanfare(res.isNewSpecies ? 'discover' : 'adopt')
    setState(maybeCompleteTutorial(res.state, 'adopt_or_place_creature'))
    showToast(copy('toast_adopted'))
  }

  const handleDispatchExpedition = (zoneId: ExpeditionZoneId) => {
    const res = dispatchExpedition(state, zoneId)
    if (res.error) {
      showToast(res.error, 'error')
      return
    }
    setState(maybeCompleteTutorial(res.state, 'launch_expedition'))
    showToast(copy('toast_expedition_launch'))
  }

  const handleSynthesize = (parentAId: string, parentBId: string, options: SynthesisOptions) => {
    const res = synthesizeCreatures(state, parentAId, parentBId, options)
    if (res.error) {
      showToast(res.error, 'error')
      return
    }
    audioBus.playFanfare(res.isChimera ? 'chimera' : 'synthesis')
    setState(maybeCompleteTutorial(res.state, 'synthesis_or_automaton'))
    showToast(copy('toast_synthesis_done', { name: res.offspringName ?? 'Hybrid' }))
  }

  const handleCraftAutomaton = (speciesId: string) => {
    const res = craftAutomaton(state, speciesId)
    if (res.error) {
      showToast(res.error, 'error')
      return
    }
    audioBus.playFanfare('automaton')
    setState(maybeCompleteTutorial(res.state, 'synthesis_or_automaton'))
    showToast(copy('toast_automaton_crafted', { name: speciesId }))
  }

  const handleArenaComplete = (winnerId: string, loserId: string) => {
    const res = recordArenaMatchResult(state, winnerId, loserId)
    audioBus.playFanfare('arena_win')
    setState(maybeCompleteTutorial(res.state, 'run_arena_match'))
    const winnerName = res.state.creatures[winnerId]?.nickname ?? 'Champion'
    showToast(
      copy('toast_arena_complete', {
        winner: winnerName,
        cash: res.cashReward,
        rp: res.rpReward,
      }),
    )
    return {
      cashReward: res.cashReward,
      rpReward: res.rpReward,
      supermaxStressWarning: res.supermaxStressWarning,
    }
  }

  const handleStartShow = (creatureId: string) => {
    const res = runShowExhibit(state, creatureId)
    audioBus.playFanfare('show')
    setState(maybeCompleteTutorial(res.state, 'host_show'))
    const starName = res.state.creatures[creatureId]?.nickname ?? 'Performer'
    showToast(
      res.incidentOccurred
        ? copy('toast_show_incident', { star: starName })
        : copy('toast_show_complete', {
            star: starName,
            guests: res.attendance,
            cash: res.cashEarned,
            rp: res.rpEarned,
          }),
      res.incidentOccurred ? 'error' : 'info',
    )
    return res
  }

  const activeTutorialTask = state.tutorial.dismissed
    ? null
    : TUTORIAL_TASKS_TABLE.find((t) => !state.tutorial.completedIds.includes(t.id)) ?? null

  const latestLogs = state.logs.slice(0, 3)

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#0e1217]">
      {/* Top Steampunk Control Bar */}
      <TopControlBar
        state={state}
        speed={speed}
        onSetSpeed={setSpeed}
        onJumpTenDays={handleJumpTenDays}
        onToggleChristmas={handleToggleChristmas}
        onChangeWeather={handleChangeWeather}
        onOpenManual={() => handleOpenManual('basics')}
        onOpenBroadcasts={handleOpenBroadcasts}
        onOpenSettings={() => setShowSettingsModal(true)}
      />

      {/* Main Workspace */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Isometric Park Canvas */}
        <main className="relative min-w-0 flex-1">
          <IsoParkCanvas
            state={state}
            tool={tool}
            selectedEnclosureId={selectedEnclosureId}
            focusRequest={focusRequest}
            onTileClick={handleTileClick}
            onGiftClick={handleGiftClick}
            onOpenExpeditionMap={() => setShowExpeditionMap(true)}
          />

          {/* Top-Left HUD Stack: Music/Fanfare Phonograph + Guided Tutorial Tasks */}
          <div className="pointer-events-none absolute top-3 left-3 z-20 flex flex-col gap-2">
            <div className="w-[285px] max-w-[calc(100%-24px)]">
              <MusicPlayerWidget />
            </div>
            <TutorialWidget
              state={state}
              onDismiss={() =>
                setState((prev) => ({ ...prev, tutorial: { ...prev.tutorial, dismissed: true } }))
              }
              onReplay={() =>
                setState((prev) => ({
                  ...prev,
                  tutorial: { completedIds: [], dismissed: false },
                }))
              }
              onOpenManualSection={(secId) => handleOpenManual(secId)}
            />
          </div>

          {/* Action Feedback Toast */}
          {toast && (
            <div className="pointer-events-none absolute top-3 right-3 z-30 max-w-sm">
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

          {/* Festive Santa Gift Unwrap Popup (3.12) */}
          {giftPopup && (
            <div className="absolute top-16 left-1/2 z-30 -translate-x-1/2">
              <div className="iron-panel flex items-start gap-3 rounded-xl border-amber-400 p-3.5 shadow-[0_0_30px_rgba(251,191,36,0.35)]">
                <Gift className="mt-0.5 h-6 w-6 shrink-0 text-red-400" />
                <div>
                  <div className="font-display text-xs font-bold tracking-wider text-amber-200 uppercase">
                    Festive Gift Unwrapped!
                  </div>
                  <div className="mt-0.5 text-sm font-bold text-emerald-200">{giftPopup.title}</div>
                  <p className="mt-0.5 text-[11px] text-[#d6cab2]">{giftPopup.detail}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setGiftPopup(null)}
                  className="iron-btn flex h-6 w-6 items-center justify-center rounded"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Bottom-Right Park Chronicle */}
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

        {/* Right Steampunk Command Console (7 Clean Tabs) */}
        <aside className="iron-panel z-10 flex w-[360px] shrink-0 flex-col border-y-0 border-r-0 sm:w-[388px]">
          <nav
            aria-label="Park management panels"
            className="grid grid-cols-7 border-b border-[#b68737]/40 bg-[#10151c]"
          >
            {TABS.map((tab) => {
              const active = activeTab === tab.id
              const isTutorialHighlight = activeTutorialTask?.highlightTarget === `tab-${tab.id}`
              return (
                <button
                  key={tab.id}
                  id={`tab-${tab.id}`}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id)
                    if (tab.id !== 'build') setTool({ mode: 'inspect' })
                    if (tab.id === 'bestiary') {
                      setState((prev) => maybeCompleteTutorial(prev, 'open_bestiary_or_manual'))
                    }
                  }}
                  className={`relative flex flex-col items-center justify-center gap-0.5 border-b-2 py-2 text-[10px] font-semibold transition ${
                    active
                      ? 'border-amber-400 bg-[#1b2430] text-amber-200'
                      : 'border-transparent text-[#9d907a] hover:bg-white/5 hover:text-[#e6dac4]'
                  }`}
                >
                  {isTutorialHighlight && !active && (
                    <span className="absolute top-1 right-1 h-2 w-2 animate-ping rounded-full bg-emerald-400" />
                  )}
                  {tab.icon}
                  <span className="truncate">{tab.label}</span>
                </button>
              )
            })}
          </nav>

          <div className="flex-1 overflow-y-auto p-3.5">
            {activeTab === 'build' && (
              <BuildPanel
                state={state}
                tool={tool}
                onSelectTool={setTool}
                onSelectEnclosure={(id) => {
                  setSelectedEnclosureId(id)
                  setActiveTab('inspector')
                  setTool({ mode: 'inspect' })
                }}
              />
            )}
            {activeTab === 'inspector' && (
              <InspectorPanel
                state={state}
                selectedEnclosureId={selectedEnclosureId}
                onSelectEnclosure={(id) => {
                  setSelectedEnclosureId(id)
                  setActiveTab('inspector')
                }}
                onFocusEnclosure={(x, y) => setFocusRequest({ x, y, nonce: Date.now() })}
                onAssignCreature={handleAssignCreature}
                onApplySoilCore={handleApplySoilCore}
                onAddFlora={handleAddFlora}
                onRemoveFlora={handleRemoveFlora}
                onInstallUpgrade={handleInstallUpgrade}
                onRepairEnclosure={handleRepairEnclosure}
                onEquipHolidaySkin={(crId, skinId) =>
                  setState((prev) => equipHolidaySkin(prev, crId, skinId))
                }
                onOpenHelp={handleOpenManual}
              />
            )}
            {activeTab === 'expedition' && (
              <ExpeditionPanel
                state={state}
                onDispatchExpedition={handleDispatchExpedition}
                onOpenExpeditionMap={() => setShowExpeditionMap(true)}
                onAdoptSpecies={handleAdoptSpecies}
                onOpenHelp={handleOpenManual}
              />
            )}
            {activeTab === 'synthesis' && (
              <SynthesisPanel
                state={state}
                onSynthesize={handleSynthesize}
                onCraftAutomaton={handleCraftAutomaton}
                onOpenHelp={handleOpenManual}
              />
            )}
            {activeTab === 'arena' && (
              <ArenaPanel
                state={state}
                onMatchComplete={handleArenaComplete}
                onBuildArenaShortcut={() => {
                  setActiveTab('build')
                  setTool({ mode: 'structure', kind: 'arena' })
                }}
                onOpenHelp={handleOpenManual}
              />
            )}
            {activeTab === 'shows' && (
              <ShowsPanel
                state={state}
                onStartShow={handleStartShow}
                onBuildAmphitheaterShortcut={() => {
                  setActiveTab('build')
                  setTool({ mode: 'structure', kind: 'amphitheater' })
                }}
                onOpenHelp={handleOpenManual}
              />
            )}
            {activeTab === 'bestiary' && (
              <BestiaryPanel state={state} onOpenHelp={handleOpenManual} />
            )}
          </div>
        </aside>
      </div>

      {/* Dedicated Interactive Expedition Map Overlay (3.8) */}
      {showExpeditionMap && state.activeExpedition && (
        <ExpeditionMapView
          state={state}
          onMoveRover={(x, y) => setState((prev) => moveExpeditionRover(prev, x, y))}
          onCollectNode={(nodeId) => {
            const res = collectExpeditionNode(state, nodeId)
            setState(res.state)
            if (res.isNewSpecies) audioBus.playFanfare('discover')
            if (res.rewardText) showToast(res.rewardText)
          }}
          onRecallNow={() => {
            setState((prev) => recallExpeditionNow(prev))
            audioBus.playFanfare('expedition')
            showToast('Expedition extracted! Cargo transferred to park inventory.')
          }}
          onClose={() => setShowExpeditionMap(false)}
        />
      )}

      {/* Searchable In-Game Manual Modal (3.10) */}
      {manualSection !== null && (
        <ManualModal
          initialSectionId={manualSection}
          onClose={() => setManualSection(null)}
        />
      )}

      {/* Rival Zoo Video Broadcasts Modal (3.18) */}
      {showBroadcasts && (
        <BroadcastModal
          state={state}
          onAcceptChallenge={(bcId) => {
            const res = resolveRivalChallenge(state, bcId)
            setState(res.state)
            audioBus.playFanfare('challenge')
            if (res.rewardText) showToast(`Rival Challenge won! ${res.rewardText}`)
          }}
          onStudyFootage={(bcId) => {
            const res = studyRivalBroadcast(state, bcId)
            setState(res.state)
            if (res.speciesName) {
              showToast(`Studied footage: unlocked Bestiary notes for ${res.speciesName} (+10 RP)!`)
            }
          }}
          onClose={() => setShowBroadcasts(false)}
        />
      )}

      {/* Settings Modal (3.4, 3.19, 3.20) */}
      {showSettingsModal && (
        <SettingsModal
          state={state}
          onUpdateSettings={handleUpdateSettings}
          onOpenDevEditor={() => setShowDevEditor(true)}
          onOpenUe5Export={() => setShowUe5Modal(true)}
          onReplayTutorial={() =>
            setState((prev) => ({
              ...prev,
              tutorial: { completedIds: [], dismissed: false },
            }))
          }
          onTriggerSantaNow={() => {
            setState((prev) => triggerSantaVisitNow(prev))
            audioBus.playFanfare('santa')
            showToast(copy('toast_santa_visit'))
          }}
          onResetPark={handleResetPark}
          onClose={() => setShowSettingsModal(false)}
        />
      )}

      {/* Dev Creature & Creature Type Editor (3.20) */}
      {showDevEditor && (
        <DevCreatureEditorModal
          tilePackId={state.settings.tilePackId}
          onOverridesChanged={() => setDevRevision((v) => v + 1)}
          onClose={() => setShowDevEditor(false)}
        />
      )}

      {/* Unreal Engine 5.8 Data Table Export Modal */}
      {showUe5Modal && <Ue5ExportModal onClose={() => setShowUe5Modal(false)} />}
    </div>
  )
}

export default App
