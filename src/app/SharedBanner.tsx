import { Button, Paper, Text } from '@mantine/core'
import { Panel } from '@xyflow/react'
import { BookmarkPlus, Eye } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useStoryStore } from '../store/storyStore'

/** Bandeau de l'aperçu d'une story partagée : l'enregistrer dans sa bibliothèque, ou fermer. */
export function SharedBanner() {
  const { t } = useTranslation()
  const title = useStoryStore((state) => state.shared?.document.title)
  const saveShared = useStoryStore((state) => state.saveShared)
  const closeShared = useStoryStore((state) => state.closeShared)
  if (title === undefined) return null

  return (
    <Panel position="top-center">
      <Paper
        shadow="sm"
        withBorder
        role="status"
        className="flex max-w-[calc(100vw-240px)] flex-wrap items-center gap-2 px-3 py-2"
      >
        <Eye size={16} aria-hidden className="shrink-0 text-blue-600 dark:text-blue-400" />
        <Text size="sm" className="min-w-0 truncate">
          {t('share.banner', { title })}
        </Text>
        <Button size="xs" leftSection={<BookmarkPlus size={14} />} onClick={saveShared}>
          {t('share.saveToLibrary')}
        </Button>
        <Button size="xs" variant="default" onClick={closeShared}>
          {t('share.close')}
        </Button>
      </Paper>
    </Panel>
  )
}
