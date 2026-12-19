import { highlight } from '../lib/ingredients'

/** Ingredients text with palm and caution words in bold, like allergens on a label. */
export function Ingredients({ text }: { text: string }) {
  return (
    <p className="leading-relaxed">
      {highlight(text).map((s, i) =>
        s.level === 'palm' ? (
          <strong key={i} className="rounded-sm bg-palm-soft px-0.5 text-palm" title="Palm oil or palm derivative">
            {s.text}
          </strong>
        ) : s.level === 'caution' ? (
          <strong key={i} className="rounded-sm bg-caution-soft px-0.5 text-caution" title="Often palm-derived">
            {s.text}
          </strong>
        ) : (
          <span key={i}>{s.text}</span>
        ),
      )}
    </p>
  )
}

/** The "check the label for" panel shown when taking the ingredients photo. */
export function LabelCheck() {
  return (
    <div className="grid gap-3 rounded-lg border border-line bg-card p-4 text-[0.95rem] sm:grid-cols-2">
      <div>
        <p className="font-bold text-palm">Rules it out</p>
        <p className="text-ink-soft">
          Palm oil, palm fat, palm kernel, palmate, palmitate, palmitic acid, palmolein, and any “sustainable” or RSPO palm oil.
        </p>
      </div>
      <div>
        <p className="font-bold text-caution">Check carefully: often from palm</p>
        <p className="text-ink-soft">
          Vegetable oil or fat that doesn’t say which plant, emulsifiers E471 and E472 (mono- and diglycerides), glyceryl
          stearate, stearic acid.
        </p>
      </div>
    </div>
  )
}
