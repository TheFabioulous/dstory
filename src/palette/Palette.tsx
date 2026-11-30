import { ActionIcon, SimpleGrid, Text, Tooltip } from '@mantine/core'
import { Plus, type LucideIcon } from 'lucide-react'
import { useState, type DragEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { ICON_DRAG_MIME, ICONS, TOOLS, iconDragData, iconLabel, toolLabel } from '../model/icons'
import type { ElementKind, IconKey } from '../model/types'
import { useDiagramStore } from '../store/diagramStore'
import { useReplayStore } from '../store/replayStore'
import { IconSetModal } from './IconSetModal'

/**
 * `data` : contenu glissé vers le canvas (`actor:person`, `tool:group`…).
 * `onClick` / `active` : outil activé au clic (cadre de groupe : on le trace ensuite).
 */
type PaletteEntry = {
  data: string
  label: string
  Icon: LucideIcon
  onClick?: () => void
  active?: boolean
}

const iconEntries = (kind: ElementKind, keys: IconKey[]): PaletteEntry[] =>
  keys.map((key) => ({
    data: iconDragData(kind, key),
    label: iconLabel(key),
    Icon: ICONS[key].Icon,
  }))

function PaletteItem({ item }: { item: PaletteEntry }) {
  // Pendant le replay, la palette est inactive (lecture seule).
  const replaying = useReplayStore((state) => state.active)
  const onDragStart = (event: DragEvent) => {
    event.dataTransfer.setData(ICON_DRAG_MIME, item.data)
    event.dataTransfer.effectAllowed = 'copy'
  }

  return (
    <Tooltip label={item.label} position="right" withArrow>
      <ActionIcon
        variant={item.active ? 'filled' : 'light'}
        aria-pressed={item.onClick ? !!item.active : undefined}
        onClick={replaying ? undefined : item.onClick}
        size="lg"
        aria-label={item.label}
        draggable={!replaying}
        onDragStart={onDragStart}
        // Remplit sa cellule de grille (carré) : espacement régulier quelle que soit la largeur.
        className={`aspect-square h-auto w-full ${replaying ? 'opacity-50' : 'cursor-grab'}`}
      >
        <item.Icon size={22} strokeWidth={1.5} />
      </ActionIcon>
    </Tooltip>
  )
}

export function Palette() {
  const iconSet = useDiagramStore((state) => state.iconSet)
  const { t } = useTranslation()
  const replaying = useReplayStore((state) => state.active)
  const [configuring, setConfiguring] = useState(false)
  const drawingFrame = useDiagramStore((state) => state.drawingFrame)
  const startDrawingFrame = useDiagramStore((state) => state.startDrawingFrame)
  const cancelDrawingFrame = useDiagramStore((state) => state.cancelDrawingFrame)
  const toolEntries: PaletteEntry[] = TOOLS.map(({ key, Icon }) =>
    key === 'tool:group'
      ? {
          data: key,
          label: t('palette.drawFrameHint', { label: toolLabel(key) }),
          Icon,
          active: drawingFrame,
          onClick: drawingFrame ? cancelDrawingFrame : startDrawingFrame,
        }
      : { data: key, label: toolLabel(key), Icon },
  )
  // `add` : libellé du « + » qui ouvre le choix des icônes de la catégorie.
  const sections = [
    {
      title: t('palette.actors'),
      items: iconEntries('actor', iconSet.actors),
      add: t('palette.addActors'),
    },
    {
      title: t('palette.workObjects'),
      items: iconEntries('workObject', iconSet.workObjects),
      add: t('palette.addWorkObjects'),
    },
    { title: t('palette.context'), items: toolEntries, add: null },
  ]

  return (
    <nav
      aria-label="Palette"
      className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-3 py-4"
    >
      {sections.map((section) => (
        <section key={section.title} className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-1">
            <Text
              size="xs"
              className="font-semibold whitespace-nowrap text-gray-500 uppercase dark:text-gray-400"
            >
              {section.title}
            </Text>
            {section.add && (
              <Tooltip label={section.add} position="right" withArrow>
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  size="sm"
                  aria-label={section.add}
                  disabled={replaying}
                  onClick={() => setConfiguring(true)}
                >
                  <Plus size={14} />
                </ActionIcon>
              </Tooltip>
            )}
          </div>
          <SimpleGrid cols={3} spacing="xs" verticalSpacing="xs">
            {section.items.map((item) => (
              <PaletteItem key={item.data} item={item} />
            ))}
          </SimpleGrid>
        </section>
      ))}
      <IconSetModal opened={configuring} onClose={() => setConfiguring(false)} />
    </nav>
  )
}
