import {
  ActionIcon,
  Button,
  Modal,
  SegmentedControl,
  Stack,
  Text,
  Paper,
  Textarea,
  Tooltip,
} from '@mantine/core'
import { Panel } from '@xyflow/react'
import { useDisclosure } from '@mantine/hooks'
import { Pencil, Tags } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  FACTORS,
  factorValues,
  hasCharacteristics,
  type Characteristics,
  type Factor,
} from '../model/characteristics'
import { useStoryStore } from '../store/storyStore'
import { CharacteristicBadges } from './CharacteristicBadges'
import { useReadOnly } from './readOnly'

const NOT_SET = 'none'

/**
 * Caractéristiques de la story, toujours affichées en haut à gauche du canevas : pastilles,
 * phrases de début et de fin, et crayon pour les modifier (sauf en lecture seule : replay et
 * aperçu d'une story partagée).
 */
export function StoryCharacteristics() {
  const { t } = useTranslation()
  const [opened, modal] = useDisclosure(false)
  const shared = useStoryStore((state) => state.shared)
  const own = useStoryStore((state) => state.meta?.characteristics)
  const hasStory = useStoryStore((state) => state.meta !== null)
  const readOnly = useReadOnly()
  if (!shared && !hasStory) return null

  const characteristics = shared ? shared.document.characteristics : own
  // Lecture seule pendant le replay et l'aperçu d'une story partagée.
  const editable = !readOnly
  const lines = (['start', 'end'] as const).flatMap((key) => {
    const text = characteristics?.[key]?.trim()
    return text ? [{ key, text }] : []
  })

  return (
    <Panel position="top-left">
      <Paper
        shadow="xs"
        withBorder
        aria-label={t('characteristics.title')}
        role="region"
        className="flex max-w-xs flex-col gap-1.5 px-2.5 py-2"
      >
        <div className="flex items-center gap-2">
          <Tags size={14} aria-hidden className="shrink-0 text-gray-500 dark:text-gray-400" />
          {hasCharacteristics(characteristics) && factorValues(characteristics).length > 0 ? (
            <CharacteristicBadges characteristics={characteristics} size="xs" />
          ) : (
            <Text size="xs" c="dimmed">
              {hasCharacteristics(characteristics)
                ? t('characteristics.title')
                : t('characteristics.none')}
            </Text>
          )}
          {editable && (
            <Tooltip label={t('characteristics.edit')}>
              <ActionIcon
                variant="subtle"
                color="gray"
                size="xs"
                aria-label={t('characteristics.edit')}
                onClick={modal.open}
                className="ml-auto shrink-0"
              >
                <Pencil size={12} />
              </ActionIcon>
            </Tooltip>
          )}
        </div>
        {lines.map(({ key, text }) => (
          <Text key={key} size="xs" lineClamp={2} title={text}>
            <span className="font-semibold">
              {t('imageExport.captionLabel', { label: t(`characteristics.${key}`) })}
            </span>
            {text}
          </Text>
        ))}
      </Paper>
      {editable && (
        <Modal opened={opened} onClose={modal.close} title={t('characteristics.title')} centered>
          {/* Monté à chaque ouverture : le brouillon repart des caractéristiques actuelles. */}
          {opened && <CharacteristicsEditor initial={own ?? {}} onClose={modal.close} />}
        </Modal>
      )}
    </Panel>
  )
}

function CharacteristicsEditor({
  initial,
  onClose,
}: {
  initial: Characteristics
  onClose: () => void
}) {
  const { t } = useTranslation()
  const setCharacteristics = useStoryStore((state) => state.setCharacteristics)
  const [draft, setDraft] = useState<Characteristics>(initial)

  const setFactor = (factor: Factor, value: string) =>
    setDraft((current) => ({ ...current, [factor]: value === NOT_SET ? undefined : value }))

  const apply = () => {
    setCharacteristics(draft)
    onClose()
  }

  return (
    <Stack gap="md">
      {FACTORS.map(({ key, values }) => {
        const value = draft[key]
        return (
          <div key={key} className="flex flex-col gap-1">
            <Text size="sm" className="font-medium">
              {t(`characteristics.${key}`)}
            </Text>
            <SegmentedControl
              fullWidth
              aria-label={t(`characteristics.${key}`)}
              value={value ?? NOT_SET}
              onChange={(next) => setFactor(key, next)}
              data={[
                { label: t('characteristics.notSet'), value: NOT_SET },
                ...values.map((option) => ({
                  label: t(`characteristics.${option}`),
                  value: option,
                })),
              ]}
            />
            <Text size="xs" c="dimmed" className="min-h-4">
              {value ? t(`characteristics.${value}Hint`) : ''}
            </Text>
          </div>
        )
      })}
      <Textarea
        label={t('characteristics.start')}
        placeholder={t('characteristics.startPlaceholder')}
        autosize
        minRows={1}
        maxRows={3}
        value={draft.start ?? ''}
        onChange={(event) => setDraft({ ...draft, start: event.currentTarget.value })}
      />
      <Textarea
        label={t('characteristics.end')}
        placeholder={t('characteristics.endPlaceholder')}
        autosize
        minRows={1}
        maxRows={3}
        value={draft.end ?? ''}
        onChange={(event) => setDraft({ ...draft, end: event.currentTarget.value })}
      />
      <div className="flex justify-end gap-2">
        <Button variant="default" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button onClick={apply}>{t('common.apply')}</Button>
      </div>
    </Stack>
  )
}
