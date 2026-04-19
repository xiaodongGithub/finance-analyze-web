import { PageMessage } from './PageMessage'

interface PageLoadingStateProps {
  description?: string
  title?: string
}

export function PageLoadingState({
  description = '正在请求最新数据，请稍候。',
  title = '正在加载',
}: PageLoadingStateProps) {
  return (
    <div aria-busy="true">
      <PageMessage description={description} title={title} tone="info" />
    </div>
  )
}
