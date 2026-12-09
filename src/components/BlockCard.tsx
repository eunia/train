import { useState } from 'react'
import type { Block, Note } from '../routine/types'
import { FormattedText } from './FormattedText'
import { Sheet } from './Sheet'

function LinkedNote({ note }: { note: Note }) {
  if (!note.link) return <FormattedText text={note.text} className="note-text" />
  return (
    <a className="note-link" href={note.link} target="_blank" rel="noopener noreferrer">
      <span aria-hidden="true">▶ </span>
      <FormattedText text={note.text} />
    </a>
  )
}

export function BlockCard({ block }: { block: Block }) {
  const [coachOpen, setCoachOpen] = useState(false)
  const coachLinks = block.links.filter((l) => l.source === 'coach' && l.url !== block.coachNotes?.link)
  const clientParts = [block.clientNotes, ...block.extraNotes].filter((n): n is Note => !!n)

  return (
    <section className="card" aria-label={block.label}>
      <div className="card-scroll">
        <h2 className="card-label">{block.label}</h2>

        {block.content.text ? (
          <FormattedText text={block.content.text} className="workout-text" />
        ) : (
          <p className="muted">Nothing in the sheet for this block.</p>
        )}

        {block.content.link && (
          <a className="btn btn-secondary card-video" href={block.content.link} target="_blank" rel="noopener noreferrer">
            ▶ Watch video
          </a>
        )}

        {block.coachNotes && (
          <button type="button" className="btn btn-secondary coach-btn" onClick={() => setCoachOpen(true)}>
            Coach notes{block.coachNotes.link || coachLinks.length ? ' ▶' : ''}
          </button>
        )}

        {clientParts.length > 0 && (
          <div className="client-notes">
            <h3>Client notes</h3>
            {clientParts.map((n, i) => (
              <LinkedNote key={i} note={n} />
            ))}
          </div>
        )}
      </div>

      {coachOpen && block.coachNotes && (
        <Sheet title={`Coach notes · ${block.label}`} onClose={() => setCoachOpen(false)}>
          <div className="coach-note">
            <LinkedNote note={block.coachNotes} />
            {coachLinks.map((l, i) => (
              <LinkedNote key={i} note={{ text: l.label, link: l.url }} />
            ))}
          </div>
        </Sheet>
      )}
    </section>
  )
}
