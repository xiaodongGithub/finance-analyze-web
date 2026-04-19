import type { ReactNode } from 'react'
import type { RequestErrorInfo } from '../lib/api'
import { PageMessage } from './PageMessage'

interface RequestErrorMessageProps {
  actions?: ReactNode
  error: RequestErrorInfo
}

export function RequestErrorMessage({ actions, error }: RequestErrorMessageProps) {
  return (
    <PageMessage actions={actions} description={error.message} title={error.title} tone="error">
      {error.details.length > 0 ? (
        <ul className="spacer-top">
          {error.details.map((detail) => (
            <li key={detail}>{detail}</li>
          ))}
        </ul>
      ) : null}
    </PageMessage>
  )
}
