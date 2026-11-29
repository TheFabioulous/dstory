import { MantineProvider } from '@mantine/core'
import { render } from '@testing-library/react'
import { ReactFlowProvider } from '@xyflow/react'
import type { ReactElement, ReactNode } from 'react'

function Providers({ children }: { children: ReactNode }) {
  return (
    <MantineProvider>
      <ReactFlowProvider>{children}</ReactFlowProvider>
    </MantineProvider>
  )
}

export const renderApp = (ui: ReactElement) => render(ui, { wrapper: Providers })
