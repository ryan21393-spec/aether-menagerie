import React, { useState } from 'react'
import { BookOpen, CheckCircle2, ChevronDown, ChevronUp, ClipboardList, RotateCcw, X } from 'lucide-react'
import { TUTORIAL_TASKS_TABLE } from '../data'
import type { ParkState } from '../sim'

interface TutorialWidgetProps {
  state: ParkState
  onDismiss: () => void
  onReplay: () => void
  onOpenManualSection: (sectionId: string) => void
}

export const TutorialWidget: React.FC<TutorialWidgetProps> = ({
  state,
  onDismiss,
  onReplay,
  onOpenManualSection,
}) => {
  const [collapsed, setCollapsed] = useState(false)
  if (state.tutorial.dismissed) return null

  const completedCount = state.tutorial.completedIds.length
  const totalCount = TUTORIAL_TASKS_TABLE.length
  const currentTask = TUTORIAL_TASKS_TABLE.find(
    (t) => !state.tutorial.completedIds.includes(t.id),
  )

  return (
    <div className="iron-panel pointer-events-auto w-[285px] max-w-[calc(100%-24px)] rounded-lg text-xs shadow-2xl">
      <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
        <div className="flex items-center gap-1.5 font-bold text-amber-200">
          <ClipboardList className="h-3.5 w-3.5 text-emerald-400" />
          <span className="font-display text-[11px] tracking-wider uppercase">
            Warden Guide ({completedCount}/{totalCount})
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="iron-btn flex h-5 w-5 items-center justify-center rounded text-amber-200"
            title={collapsed ? 'Expand Guide' : 'Collapse Guide'}
          >
            {collapsed ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="iron-btn flex h-5 w-5 items-center justify-center rounded text-[#9e917b] hover:text-red-300"
            title="Skip / Hide Tutorial"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="border-t border-[#b68737]/30 px-2.5 py-2">
          {currentTask ? (
            <div>
              <div className="flex items-center justify-between">
                <span className="font-bold text-emerald-300">
                  Step {currentTask.order}: {currentTask.title}
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-[#c7baa3]">{currentTask.hint}</p>
              <div className="mt-2 flex items-center justify-between">
                <span className="font-mono-gauge text-[10px] text-amber-300">
                  Reward: +${currentTask.rewardCash} · +{currentTask.rewardResearch} RP
                </span>
                <button
                  type="button"
                  onClick={() => onOpenManualSection(currentTask.manualSectionId)}
                  className="flex items-center gap-1 text-[10px] font-semibold text-cyan-300 hover:underline"
                >
                  <BookOpen className="h-3 w-3" /> Open Guide
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between text-emerald-300">
              <span className="flex items-center gap-1.5 font-bold">
                <CheckCircle2 className="h-4 w-4" /> All Onboarding Tasks Complete!
              </span>
              <button
                type="button"
                onClick={onReplay}
                className="iron-btn flex items-center gap-1 rounded px-2 py-0.5 text-[10px] text-amber-200"
              >
                <RotateCcw className="h-2.5 w-2.5" /> Replay
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
