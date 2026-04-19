import type { ReactNode } from 'react'

interface PageEmptyStateProps {
  actions?: ReactNode
  align?: 'center' | 'left'
  children?: ReactNode
  description?: ReactNode
  title: string
}

export function PageEmptyState({
  actions,
  align = 'center',
  children,
  description,
  title,
}: PageEmptyStateProps) {
  return (
    <section className={`empty-card${align === 'left' ? ' empty-card--left' : ''}`}>
      <h3>{title}</h3>
      {description ? <p>{description}</p> : null}
      {children}
      {actions ? <div className="inline-actions spacer-top">{actions}</div> : null}
    </section>
  )
}
