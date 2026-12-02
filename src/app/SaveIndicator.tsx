import { Loader, Text, Tooltip } from '@mantine/core'
import { Check, TriangleAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useStoryStore } from '../store/storyStore'

/** État de l'enregistrement ; sur un écran étroit, seule l'icône reste visible. */
export function SaveIndicator() {
  const status = useStoryStore((state) => state.status)
  const error = useStoryStore((state) => state.error)
  const { t } = useTranslation()
  // Aperçu d'une story partagée : rien n'est enregistré.
  const viewingShared = useStoryStore((state) => state.shared !== null)

  if (viewingShared) return null
  if (status === 'pending') {
    return (
      <div className="flex items-center gap-1 text-gray-500 dark:text-gray-400" role="status">
        <Loader size={12} color="gray" />
        <Text size="xs" className="max-lg:sr-only">
          {t('toolbar.saving')}
        </Text>
      </div>
    )
  }

  if (status === 'error') {
    return (
      <Tooltip label={error} multiline className="max-w-72">
        <div className="flex items-center gap-1 text-red-600 dark:text-red-400" role="status">
          <TriangleAlert size={14} />
          <Text size="xs" className="max-lg:sr-only">
            {t('toolbar.saveFailed')}
          </Text>
        </div>
      </Tooltip>
    )
  }

  return (
    <div className="flex items-center gap-1 text-gray-500 dark:text-gray-400" role="status">
      <Check size={14} />
      <Text size="xs" className="max-lg:sr-only">
        {t('toolbar.saved')}
      </Text>
    </div>
  )
}
