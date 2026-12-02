import { Text, Tooltip, UnstyledButton } from '@mantine/core'
import { Folder } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useStoryStore } from '../store/storyStore'

/**
 * Dossier de la story ouverte, dans le fil d'Ariane du header (« DStory / Dossier / Titre »).
 * Un clic ouvre la liste des stories, qui s'ouvre sur ce dossier. Rien si la story est hors dossier.
 */
export function StoryFolder({ onOpen }: { onOpen: () => void }) {
  const name = useStoryStore((state) => {
    // Une story partagée n'est rangée dans aucun dossier.
    if (state.shared) return undefined
    const folderId = state.stories.find((story) => story.id === state.meta?.id)?.folderId
    return folderId ? state.folders.find((folder) => folder.id === folderId)?.name : undefined
  })
  const { t } = useTranslation()
  if (!name) return null

  return (
    <>
      {/* Zone étroite (conteneur du fil d'Ariane, cf. Toolbar) : l'icône seule, le nom en infobulle. */}
      <Tooltip label={name}>
        <UnstyledButton
          onClick={onOpen}
          aria-label={t('toolbar.folder', { name })}
          className="flex max-w-40 min-w-0 shrink-[3] items-center gap-1.5 rounded px-1 text-gray-600 hover:bg-gray-100 @max-[28rem]:shrink-0 dark:text-gray-300 dark:hover:bg-neutral-800"
        >
          <Folder size={16} aria-hidden className="shrink-0" />
          <Text className="truncate @max-[28rem]:hidden">{name}</Text>
        </UnstyledButton>
      </Tooltip>
      <Text className="text-gray-400 dark:text-gray-500">/</Text>
    </>
  )
}
