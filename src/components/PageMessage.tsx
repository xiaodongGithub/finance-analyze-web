import type { ReactNode } from 'react'

type PageMessageTone = 'info' | 'success' | 'error'

interface PageMessageProps {
  actions?: ReactNode
  children?: ReactNode
  description?: ReactNode
  title?: string
  tone?: PageMessageTone
}

export function PageMessage({
  actions,
  children,
  description,
  title,
  tone = 'info',
}: PageMessageProps) {
  const liveRole = tone === 'error' ? 'alert' : 'status'
  const liveMode = tone === 'error' ? 'assertive' : 'polite'

  return (
    <section aria-atomic="true" aria-live={liveMode} className={`message message--${tone}`} role={liveRole}>
      {title ? <h4>{title}</h4> : null}
      {description ? <p>{description}</p> : null}
      {children}
      {actions ? <div className="inline-actions spacer-top">{actions}</div> : null}
    </section>
  )
}
