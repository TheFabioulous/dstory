import { Button, Notification, Text } from '@mantine/core'
import { DatabaseBackup } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { needsBackupReminder } from '../persistence/library'
import { useReplayStore } from '../store/replayStore'
import { useStoryStore } from '../store/storyStore'

/**
 * Rappel discret de sauvegarde : des stories ont changé et la dernière sauvegarde (ou la première
 * utilisation) date de plus de 7 jours. « Plus tard » le reporte de 7 jours.
 */
export function BackupReminder() {
  const { t } = useTranslation()
  const stories = useStoryStore((state) => state.stories)
  const backup = useStoryStore((state) => state.backup)
  const exportLibrary = useStoryStore((state) => state.exportLibrary)
  const snooze = useStoryStore((state) => state.snoozeBackupReminder)
  const replaying = useReplayStore((state) => state.active)

  const due = needsBackupReminder({
    storiesUpdatedAt: stories.map((story) => story.updatedAt),
    ...backup,
  })
  if (!due || replaying) return null

  return (
    <Notification
      icon={<DatabaseBackup size={16} />}
      color="blue"
      title={t('library.reminderTitle')}
      withCloseButton={false}
      role="status"
      // En bas à gauche, à côté de la palette : la notification de réparation est en bas à droite.
      className="fixed bottom-4 left-[192px] z-[2000] w-96 max-w-[calc(100vw-208px)]"
    >
      <Text size="sm">{t('library.reminderText')}</Text>
      <div className="mt-2 flex gap-2">
        <Button size="xs" onClick={() => exportLibrary()}>
          {t('library.reminderSave')}
        </Button>
        <Button size="xs" variant="default" onClick={snooze}>
          {t('library.reminderLater')}
        </Button>
      </div>
    </Notification>
  )
}
