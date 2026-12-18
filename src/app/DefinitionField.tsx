import { Text, Textarea, UnstyledButton } from '@mantine/core'
import { Pencil } from 'lucide-react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useStoryStore } from '../store/storyStore'

/**
 * Définition d'un nom du dictionnaire : un clic dessus la modifie en place (Entrée valide,
 * Maj+Entrée va à la ligne, Échap annule). Sans définition, propose d'en ajouter une.
 * Utilisée dans le dictionnaire et sous la barre d'un élément sélectionné.
 */
export function DefinitionField({
  name,
  definition,
  editable,
  fieldClassName = 'w-full',
  pencil = false,
}: {
  name: string
  definition: string | undefined
  editable: boolean
  /** Largeur du champ de saisie (sur le canvas : fixe, la carte s'ajustant au contenu). */
  fieldClassName?: string
  /** Crayon à côté de la définition, pour montrer qu'elle se modifie. */
  pencil?: boolean
}) {
  const { t } = useTranslation()
  const setDefinition = useStoryStore((state) => state.setDefinition)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  // Évite un second enregistrement par le blur qui suit Entrée / Échap.
  const settled = useRef(false)

  const start = () => {
    settled.current = false
    setDraft(definition ?? '')
    setEditing(true)
  }
  const finish = (commit: boolean) => {
    if (settled.current) return
    settled.current = true
    if (commit) setDefinition(name, draft)
    setEditing(false)
  }

  if (editing) {
    return (
      <Textarea
        size="xs"
        autosize
        minRows={2}
        maxRows={6}
        autoFocus
        aria-label={t('storyText.definitionOf', { name })}
        placeholder={t('storyText.definitionPlaceholder')}
        // Échap annule la saisie sans fermer la fenêtre qui la contient (attribut lu par Mantine).
        data-mantine-stop-propagation="true"
        value={draft}
        onChange={(event) => setDraft(event.currentTarget.value)}
        onBlur={() => finish(true)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault()
            finish(true)
          }
          if (event.key === 'Escape') finish(false)
        }}
        // Sur le canvas : ni déplacement de l'élément, ni zoom pendant la saisie.
        className={`nodrag nowheel ${fieldClassName}`}
      />
    )
  }
  if (definition) {
    const text = (
      <Text size="sm" c="dimmed" className="whitespace-pre-wrap">
        {definition}
      </Text>
    )
    return editable ? (
      <UnstyledButton
        onClick={start}
        aria-label={t('storyText.editDefinition', { name })}
        title={t('storyText.editDefinitionHint')}
        className="flex w-full items-start gap-1.5 rounded-sm text-left hover:bg-gray-100 dark:hover:bg-gray-800"
      >
        {text}
        {pencil && (
          <Pencil
            size={12}
            aria-hidden
            className="mt-1 shrink-0 text-gray-400 dark:text-gray-500"
          />
        )}
      </UnstyledButton>
    ) : (
      text
    )
  }
  return editable ? (
    <UnstyledButton
      onClick={start}
      aria-label={t('storyText.addDefinition', { name })}
      className="text-xs text-gray-500 italic hover:text-blue-600 dark:text-gray-400 dark:hover:text-blue-400"
    >
      {t('storyText.addDefinitionHint')}
    </UnstyledButton>
  ) : null
}
