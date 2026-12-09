import { splitDividers } from '../routine/text'

/** Trainer text exactly as written; "- - - - - -" lines become dividers. */
export function FormattedText({ text, className }: { text: string; className?: string }) {
  return (
    <div className={className}>
      {splitDividers(text).map((part, i) =>
        part.type === 'divider' ? (
          <hr key={i} className="divider" />
        ) : (
          <p key={i} className="pre">
            {part.text}
          </p>
        ),
      )}
    </div>
  )
}
