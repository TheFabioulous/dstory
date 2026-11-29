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
  ImageDown,
  Play,
  Maximize,
  Moon,
  Redo2,
  Square,
  Sun,
  Undo2,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
} from 'lucide-react'
import { useDiagramStore } from '../store/diagramStore'
import { useDisclosure } from '@mantine/hooks'
import { ImageExportModal } from '../export/ImageExportModal'
import { useReplayStore } from '../store/replayStore'
import { SaveIndicator } from './SaveIndicator'
import { StoryTitle } from './StoryTitle'
import { useReplay } from './useReplay'

type ToolProps = { label: string; icon: LucideIcon; onClick: () => void; disabled?: boolean }

function Tool({ label, icon: Icon, onClick, disabled }: ToolProps) {
  return (
    <Tooltip label={label}>
      <ActionIcon
        variant="subtle"
        size="lg"
        aria-label={label}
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
  const { setColorScheme } = useMantineColorScheme()
  const colorScheme = useComputedColorScheme('light')

  return (
    <div className="flex h-full items-center justify-between px-4">
      <div className="flex min-w-0 items-center gap-2">
        <Tool label="Stories" icon={FolderOpen} onClick={onOpenStories} />
        <Text className="font-semibold">dstory</Text>
        <Text className="text-gray-400 dark:text-gray-500">/</Text>
        <StoryTitle />
        <SaveIndicator />
      </div>
      <div className="flex items-center gap-1">
        {replay.active ? (
          <Tool label="Quitter le replay" icon={Square} onClick={stopReplay} />
        ) : (
          <Tool
            label={replay.count ? 'Replay de la story' : 'Replay : aucune activité numérotée'}
            icon={Play}
            onClick={() => startReplay(replay.count)}
            disabled={replay.count === 0}
          />
        )}
        <Tool
          label="Exporter en image"
          icon={ImageDown}
          onClick={imageModal.open}
          disabled={isEmpty || replay.active}
        />
        <div className="mx-2 h-6 w-px bg-gray-300 dark:bg-gray-600" />
        <Tool label="Annuler" icon={Undo2} onClick={undo} disabled={!canUndo || replay.active} />
        <Tool label="Rétablir" icon={Redo2} onClick={redo} disabled={!canRedo || replay.active} />
        <div className="mx-2 h-6 w-px bg-gray-300 dark:bg-gray-600" />
        <Tool label="Zoom arrière" icon={ZoomOut} onClick={() => zoomOut()} />
        <Tool label="Zoom avant" icon={ZoomIn} onClick={() => zoomIn()} />
        <Tool
          label="Tout afficher"
          icon={Maximize}
          onClick={() => fitView({ padding: '15%', maxZoom: 1.5, duration: 200 })}
        />
        <div className="mx-2 h-6 w-px bg-gray-300 dark:bg-gray-600" />
        <Tool
          label={colorScheme === 'dark' ? 'Thème clair' : 'Thème sombre'}
          icon={colorScheme === 'dark' ? Sun : Moon}
          onClick={() => setColorScheme(colorScheme === 'dark' ? 'light' : 'dark')}
        />
      </div>
      <ImageExportModal opened={imageOpened} onClose={imageModal.close} />
    </div>
  )
}
