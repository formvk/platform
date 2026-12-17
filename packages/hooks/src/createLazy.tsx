import type { FC } from 'react'
import { lazy, Suspense } from 'react'

const renderDefaultFallback = () => {
  return <div />
}

/*! #__NO_SIDE_EFFECTS__ */
export function createLazy<Props extends {}>(
  load: () => Promise<{ default: FC<Props> }>,
  renderFallback = renderDefaultFallback
): FC<Props> {
  const Component = lazy(load) as unknown as FC<Props>
  return (props: Props) => (
    <Suspense fallback={renderFallback()}>
      <Component {...props} />
    </Suspense>
  )
}
