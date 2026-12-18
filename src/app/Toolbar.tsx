import {
  ActionIcon,
  Text,
  Tooltip,
  useComputedColorScheme,
  useMantineColorScheme,
} from '@mantine/core'
import { useReactFlow } from '@xyflow/react'
import {
  FolderOpen,
  Grid3x3,
  ImageDown,
  Play,
  Maximize,
  Moon,
  Redo2,
  ScrollText,
  Share2,
  Square,
  Sun,
  Undo2,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { LanguageMenu } from './LanguageMenu'
import { StoryTextModal } from './StoryTextModal'
import { useReadOnly } from './readOnly'
import { Logo } from './Logo'
import { useDiagramStore } from '../store/diagramStore'
import { useDisclosure } from '@mantine/hooks'
import { ImageExportModal } from '../export/ImageExportModal'
import { ShareModal } from '../stories/ShareModal'
import { usePreferencesStore } from '../store/preferencesStore'
import { useReplayStore } from '../store/replayStore'
import { SaveIndicator } from './SaveIndicator'
import { StoryFolder } from './StoryFolder'
import { StoryTitle } from './StoryTitle'
import { useReplay } from './useReplay'

type ToolProps = {
  label: string
  icon: LucideIcon
  onClick: () => void
  disabled?: boolean
  /** Bouton bascule : état enfoncé. */
  active?: boolean
}

function Tool({ label, icon: Icon, onClick, disabled, active }: ToolProps) {
  return (
    <Tooltip label={label}>
      <ActionIcon
        variant={active ? 'light' : 'subtle'}
        size="lg"
        aria-label={label}
        aria-pressed={active}
        onClick={onClick}
        disabled={disabled}
      >
        <Icon size={18} />
      </ActionIcon>
    </Tooltip>
  )
}

export function Toolbar({ onOpenStories }: { onOpenStories: () => void }) {
  const undo = useDiagramStore((state) => state.undo)
  const redo = useDiagramStore((state) => state.redo)
  const canUndo = useDiagramStore((state) => state.history.past.length > 0)
  const canRedo = useDiagramStore((state) => state.history.future.length > 0)
  const { zoomIn, zoomOut, fitView } = useReactFlow()
  const replay = useReplay()
  const startReplay = useReplayStore((state) => state.start)
  const stopReplay = useReplayStore((state) => state.stop)
  const isEmpty = useDiagramStore((state) => state.nodes.length === 0)
  const [imageOpened, imageModal] = useDisclosure(false)
  const [shareOpened, shareModal] = useDisclosure(false)
  const [textOpened, textModal] = useDisclosure(false)
  const { setColorScheme } = useMantineColorScheme()
  const colorScheme = useComputedColorScheme('light')
  const snapToGrid = usePreferencesStore((state) => state.snapToGrid)
  const toggleSnapToGrid = usePreferencesStore((state) => state.toggleSnapToGrid)
  const { t } = useTranslation()
  const readOnly = useReadOnly()

  return (
    <div className="flex h-full items-center justify-between px-4">
      {/* Conteneur : le fil d'Ariane s'adapte à la place que lui laisse la barre d'outils. */}
      <div className="@container flex min-w-0 flex-1 items-center gap-2">
        <Tool label={t('toolbar.stories')} icon={FolderOpen} onClick={onOpenStories} />
        <Logo />
        <Text className="text-gray-400 dark:text-gray-500">/</Text>
        <StoryFolder onOpen={onOpenStories} />
        <StoryTitle />
        <SaveIndicator />
      </div>
      <div className="flex items-center gap-1">
        {replay.active ? (
          <Tool label={t('toolbar.quitReplay')} icon={Square} onClick={stopReplay} />
        ) : (
          <Tool
            label={replay.count ? t('toolbar.replay') : t('toolbar.replayUnavailable')}
            icon={Play}
            onClick={() => startReplay(replay.count)}
            disabled={replay.count === 0}
          />
        )}
        <Tool label={t('storyText.button')} icon={ScrollText} onClick={textModal.open} />
        <Tool label={t('share.button')} icon={Share2} onClick={shareModal.open} />
        <Tool
          label={t('toolbar.exportImage')}
          icon={ImageDown}
          onClick={imageModal.open}
          disabled={isEmpty || replay.active}
        />
        <div className="mx-2 h-6 w-px bg-gray-300 dark:bg-gray-600" />
        <Tool
          label={t('toolbar.undo')}
          icon={Undo2}
          onClick={undo}
          disabled={!canUndo || readOnly}
        />
        <Tool
          label={t('toolbar.redo')}
          icon={Redo2}
          onClick={redo}
          disabled={!canRedo || readOnly}
        />
        <div className="mx-2 h-6 w-px bg-gray-300 dark:bg-gray-600" />
        <Tool label={t('toolbar.zoomOut')} icon={ZoomOut} onClick={() => zoomOut()} />
        <Tool label={t('toolbar.zoomIn')} icon={ZoomIn} onClick={() => zoomIn()} />
        <Tool
          label={t('toolbar.fitView')}
          icon={Maximize}
          onClick={() => fitView({ padding: '15%', maxZoom: 1.5, duration: 200 })}
        />
        <Tool
          label={snapToGrid ? t('toolbar.snapGridOn') : t('toolbar.snapGrid')}
          icon={Grid3x3}
          active={snapToGrid}
          onClick={toggleSnapToGrid}
        />
        <div className="mx-2 h-6 w-px bg-gray-300 dark:bg-gray-600" />
        <Tool
          label={colorScheme === 'dark' ? t('toolbar.lightTheme') : t('toolbar.darkTheme')}
          icon={colorScheme === 'dark' ? Sun : Moon}
          onClick={() => setColorScheme(colorScheme === 'dark' ? 'light' : 'dark')}
        />
        <LanguageMenu />
      </div>
      <ImageExportModal opened={imageOpened} onClose={imageModal.close} />
      <ShareModal opened={shareOpened} onClose={shareModal.close} />
      <StoryTextModal opened={textOpened} onClose={textModal.close} />
    </div>
  )
}
