import type { BlockKind } from '../routine/types'
import type { TimerDraft, TimerSetup } from './types'

function newId(blockKey: string): string {
  const rand = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  return `${blockKey}#${rand}`
}

export function liveForBlock(all: Iterable<TimerSetup>, blockKey: string): TimerSetup[] {
  return [...all].filter((s) => s.blockKey === blockKey && !s.deleted).sort((a, b) => a.order - b.order)
}

/**
 * The records to write so a block's setups become `drafts`: kept and new
 * setups in the given order, and tombstones for ones that were removed.
 */
export function blockChanges(
  all: Iterable<TimerSetup>,
  blockKey: string,
  source: { kind: BlockKind; text: string },
  drafts: TimerDraft[],
  now = new Date().toISOString(),
): TimerSetup[] {
  const existing = new Map(liveForBlock(all, blockKey).map((s) => [s.id, s]))
  const kept = new Set<string>()
  const out: TimerSetup[] = drafts.map((d, order) => {
    const prev = d.id ? existing.get(d.id) : undefined
    if (prev) kept.add(prev.id)
    return {
      id: prev?.id ?? newId(blockKey),
      blockKey,
      label: d.label.trim(),
      config: d.config,
      order,
      source,
      createdAt: prev?.createdAt ?? now,
      updatedAt: now,
    }
  })
  for (const s of existing.values()) if (!kept.has(s.id)) out.push({ ...s, deleted: true, updatedAt: now })
  return out
}
