import { ActionIcon, Popover, SimpleGrid, Tooltip, UnstyledButton } from '@mantine/core'
import { Ban, Check, Palette } from 'lucide-react'
import { useState } from 'react'
import { COLOR_KEYS, COLORS, colorLabel, type ColorKey } from '../model/colors'
import { useDiagramStore } from '../store/diagramStore'
import { useTranslation } from 'react-i18next'

/**
 * Bouton « Couleur » des barres d'outils : pastilles de la palette, plus « Aucune ».
 * `current` : couleur commune des nœuds (mise en avant), `undefined` si elles diffèrent.
 */
export function ColorButton({
  ids,
  current,
  size = 'md',
}: {
  ids: string[]
  current?: ColorKey | null
  /** Taille du bouton : `xs` à côté du verbe d'une activité. */
  size?: 'xs' | 'md'
}) {
  const { t } = useTranslation()
  const setNodeColor = useDiagramStore((state) => state.setNodeColor)
  const [opened, setOpened] = useState(false)

  const pick = (color: ColorKey | null) => {
    setNodeColor(ids, color)
    setOpened(false)
  }

  return (
    <Popover opened={opened} onChange={setOpened} position="bottom" shadow="md" withArrow>
      <Popover.Target>
        <Tooltip label={t('color.button')} disabled={opened}>
          <ActionIcon
            variant={size === 'xs' ? 'subtle' : 'default'}
            size={size}
            aria-label={t('color.button')}
            onClick={() => setOpened((open) => !open)}
          >
            <Palette size={size === 'xs' ? 12 : 16} />
          </ActionIcon>
        </Tooltip>
      </Popover.Target>
      <Popover.Dropdown>
        <SimpleGrid cols={5} spacing={6} verticalSpacing={6}>
          {COLOR_KEYS.map((key) => (
            <Tooltip key={key} label={colorLabel(key)} openDelay={300}>
              <UnstyledButton
                aria-label={colorLabel(key)}
                aria-pressed={current === key}
                onClick={() => pick(key)}
                className={`flex size-7 items-center justify-center rounded-full text-white ${COLORS[key].swatchClass}`}
              >
                {current === key && <Check size={14} strokeWidth={3} />}
              </UnstyledButton>
            </Tooltip>
          ))}
          <Tooltip label={t('color.none')} openDelay={300}>
            <UnstyledButton
              aria-label={t('color.noneLabel')}
              aria-pressed={current === null}
              onClick={() => pick(null)}
              className="flex size-7 items-center justify-center rounded-full border border-gray-300 text-gray-500 dark:border-gray-600 dark:text-gray-400"
            >
              <Ban size={14} />
            </UnstyledButton>
          </Tooltip>
        </SimpleGrid>
      </Popover.Dropdown>
    </Popover>
  )
}
