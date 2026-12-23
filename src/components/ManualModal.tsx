import React, { useMemo, useState } from 'react'
import { BookOpen, Download, Search, X } from 'lucide-react'
import { MANUAL_SECTIONS_TABLE } from '../data'

interface ManualModalProps {
  initialSectionId?: string | null
  onClose: () => void
}

export const ManualModal: React.FC<ManualModalProps> = ({ initialSectionId, onClose }) => {
  const [query, setQuery] = useState('')
  const [activeId, setActiveId] = useState<string>(
    initialSectionId && MANUAL_SECTIONS_TABLE.some((s) => s.id === initialSectionId)
      ? initialSectionId
      : MANUAL_SECTIONS_TABLE[0].id,
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return MANUAL_SECTIONS_TABLE
    return MANUAL_SECTIONS_TABLE.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q) ||
        s.bullets.some((b) => b.toLowerCase().includes(q)),
    )
  }, [query])

  const activeSection =
    filtered.find((s) => s.id === activeId) ?? filtered[0] ?? MANUAL_SECTIONS_TABLE[0]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="iron-panel flex h-[82vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#b68737]/40 px-4 py-3">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-amber-400" />
            <div>
              <h2 className="font-display text-sm font-bold tracking-wider text-amber-200 uppercase">
                Warden&apos;s Field Manual &amp; Reference
              </h2>
              <p className="text-[11px] text-[#a59780]">
                Searchable handbook covering habitats, fauna health, storms, expeditions, arena, shows, synthesis &amp; modding.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="/Aether_Menagerie_Instruction_Manual.pdf"
              download="Aether_Menagerie_Instruction_Manual.pdf"
              target="_blank"
              rel="noopener noreferrer"
              className="iron-btn flex items-center gap-1 rounded px-2.5 py-1 text-[11px] text-amber-200"
            >
              <Download className="h-3.5 w-3.5" /> PDF Booklet
            </a>
            <button
              type="button"
              onClick={onClose}
              className="iron-btn flex h-7 w-7 items-center justify-center rounded"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/* Left Topic Sidebar */}
          <aside className="flex w-64 shrink-0 flex-col border-r border-[#b68737]/30 bg-[#10161d] p-2.5">
            <div className="relative mb-2">
              <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-[#8f836e]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search manual..."
                className="w-full rounded border border-[#b68737]/35 bg-[#0a0f14] py-1.5 pr-2 pl-8 text-xs text-[#f0e5d1] focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div className="flex flex-1 flex-col gap-1 overflow-y-auto">
              {filtered.map((sec) => {
                const selected = sec.id === activeSection.id
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setActiveId(sec.id)}
                    className={`flex items-center gap-2 rounded px-2.5 py-2 text-left text-xs transition ${
                      selected
                        ? 'bg-amber-500/20 font-bold text-amber-200 ring-1 ring-amber-400/50'
                        : 'text-[#bfb29b] hover:bg-white/5 hover:text-amber-100'
                    }`}
                  >
                    <span>{sec.icon}</span>
                    <span className="truncate">{sec.title}</span>
                  </button>
                )
              })}
            </div>
          </aside>

          {/* Right Article View */}
          <div className="flex-1 overflow-y-auto p-5">
            <div className="flex items-center gap-2.5">
              <span className="text-2xl">{activeSection.icon}</span>
              <h3 className="font-display text-lg font-bold text-[#f6ebd5]">
                {activeSection.title}
              </h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-amber-200/90">
              {activeSection.summary}
            </p>
            <div className="brass-divider my-4" />
            <ul className="flex flex-col gap-3">
              {activeSection.bullets.map((bullet, idx) => (
                <li
                  key={idx}
                  className="iron-inset rounded-lg p-3 text-xs leading-relaxed text-[#dfd3be]"
                >
                  {bullet}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
