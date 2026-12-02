import { Alert, Button, Text } from '@mantine/core'
import { DatabaseBackup, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useStoryStore } from '../store/storyStore'
import { relativeTime } from './relativeTime'

/** Bas de la liste des stories : sauvegarde de toute la bibliothèque dans un fichier. */
export function BackupSection() {
  const { t } = useTranslation()
  const lastBackup = useStoryStore((state) => state.backup.lastBackup)
  const persisted = useStoryStore((state) => state.persisted)
  const exportLibrary = useStoryStore((state) => state.exportLibrary)
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null)

  const backup = () => {
    const result = exportLibrary()
    if (!result.ok) setMessage({ error: true, text: result.error })
    else if (result.value.skipped)
      setMessage({
        error: false,
        text: t('library.exportSkipped', { count: result.value.skipped }),
      })
    else setMessage(null)
  }

  return (
    <section
      aria-label={t('library.section')}
      className="flex flex-col gap-2 border-t border-gray-200 pt-3 dark:border-gray-700"
    >
      <Text size="sm" className="font-medium">
        {t('library.section')}
      </Text>
      <Text size="xs" c="dimmed">
        {lastBackup
          ? t('library.lastBackup', { when: relativeTime(lastBackup) })
          : t('library.neverBackedUp')}
      </Text>
      <Button variant="default" leftSection={<DatabaseBackup size={16} />} onClick={backup}>
        {t('library.backup')}
      </Button>
      <Text size="xs" c="dimmed">
        {t('library.backupHint')}
      </Text>
      {persisted && (
        <Text size="xs" c="dimmed" className="flex items-center gap-1">
          <ShieldCheck size={14} aria-hidden className="shrink-0 text-green-600" />
          {t('library.persisted')}
        </Text>
      )}
      {message && (
        <Alert
          color={message.error ? 'red' : 'yellow'}
          variant="light"
          withCloseButton
          onClose={() => setMessage(null)}
        >
          {message.text}
        </Alert>
      )}
    </section>
  )
}
