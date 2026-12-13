import type { TemplateId } from '../lib/store'
import { TEMPLATES, TemplateThumb, type TemplateInfo } from './templates/Templates'

type Props = {
  defaultTemplate: TemplateId
  onPick: (t: TemplateInfo) => void
  onSetDefault: (id: TemplateId) => void
}

/** All the page templates, to start today's page with one, or open the week or month. */
export function TemplateGallery({ defaultTemplate, onPick, onSetDefault }: Props) {
  return (
    <div className="gallery">
      <header className="week-title">
        <span className="tape tape-pink" />
        <span className="week-label">page templates</span>
        <span className="week-range">tap one to fill it in for today</span>
      </header>
      <div className="gallery-grid">
        {TEMPLATES.map((t) => {
          const isDay = t.id !== 'weekly' && t.id !== 'monthly'
          return (
            <div key={t.id} className={`card gallery-card tone-${t.tone}`}>
              <button className="gallery-open" onClick={() => onPick(t)}>
                <TemplateThumb info={t} size={84} />
                <span className="gallery-text">
                  <span className="gallery-name">{t.name}</span>
                  <span className="gallery-blurb">{t.blurb}</span>
                </span>
              </button>
              {isDay && (
                <label className="gallery-default">
                  <input
                    type="radio"
                    name="default-template"
                    checked={defaultTemplate === t.id}
                    onChange={() => onSetDefault(t.id as TemplateId)}
                  />
                  new days start with this
                </label>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
