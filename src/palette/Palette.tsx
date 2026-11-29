import { ActionIcon, Text, Tooltip } from '@mantine/core'
import type { DragEvent } from 'react'
import { useReplayStore } from '../store/replayStore'
import { ICON_DRAG_MIME, iconsOfKind, type IconDefinition } from '../model/icons'
import type { ElementKind } from '../model/types'

const SECTIONS: { kind: ElementKind; title: string }[] = [
  { kind: 'actor', title: 'Acteurs' },
  { kind: 'workObject', title: 'Objets' },
]

function PaletteItem({ icon }: { icon: IconDefinition }) {
  // Pendant le replay, la palette est inactive (lecture seule).
  const replaying = useReplayStore((state) => state.active)
  const onDragStart = (event: DragEvent) => {
    event.dataTransfer.setData(ICON_DRAG_MIME, icon.key)
    event.dataTransfer.effectAllowed = 'copy'
  }

  return (
    <Tooltip label={icon.label} position="right" withArrow>
      <ActionIcon
        variant="light"
        size="xl"
        aria-label={icon.label}
        draggable={!replaying}
        onDragStart={onDragStart}
        className={replaying ? 'opacity-50' : 'cursor-grab'}
      >
        <icon.Icon size={24} strokeWidth={1.5} />
      </ActionIcon>
    </Tooltip>
  )
}

export function Palette() {
  return (
    <nav aria-label="Palette" className="flex flex-col items-center gap-4 overflow-y-auto py-4">
      {SECTIONS.map((section) => (
        <section key={section.kind} className="flex flex-col items-center gap-2">
          <Text size="xs" className="font-semibold text-gray-500 uppercase dark:text-gray-400">
            {section.title}
          </Text>
          {iconsOfKind(section.kind).map((icon) => (
            <PaletteItem key={icon.key} icon={icon} />
          ))}
        </section>
      ))}
    </nav>
  )
}
