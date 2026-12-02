import { AppShell } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { ReactFlowProvider } from '@xyflow/react'
import { AboutFooter } from './app/AboutFooter'
import { BackupReminder } from './app/BackupReminder'
import { Toolbar } from './app/Toolbar'
import { StoryNotice } from './app/StoryNotice'
import { useAutosave } from './app/useAutosave'
import { useDocumentTitle } from './app/useDocumentTitle'
import { useSharedLink } from './app/useSharedLink'
import { useShortcuts } from './app/useShortcuts'
import { Canvas } from './canvas/Canvas'
import { Palette } from './palette/Palette'
import { StoriesDrawer } from './stories/StoriesDrawer'

function Shell() {
  useShortcuts()
  useAutosave()
  useDocumentTitle()
  useSharedLink()
  const [storiesOpened, stories] = useDisclosure(false)

  return (
    <AppShell header={{ height: 56 }} navbar={{ width: 176, breakpoint: 0 }}>
      <AppShell.Header>
        <Toolbar onOpenStories={stories.open} />
      </AppShell.Header>
      <AppShell.Navbar>
        <Palette />
        <AboutFooter />
      </AppShell.Navbar>
      <AppShell.Main className="h-dvh">
        <Canvas />
      </AppShell.Main>
      <StoriesDrawer opened={storiesOpened} onClose={stories.close} />
      <StoryNotice />
      <BackupReminder />
    </AppShell>
  )
}

export default function App() {
  return (
    <ReactFlowProvider>
      <Shell />
    </ReactFlowProvider>
  )
}
