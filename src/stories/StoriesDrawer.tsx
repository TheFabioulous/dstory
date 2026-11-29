import {
  ActionIcon,
  Alert,
  Button,
  Drawer,
  FileButton,
  Menu,
  Modal,
  NavLink,
  Text,
  TextInput,
} from '@mantine/core'
import { Copy, Download, EllipsisVertical, Pencil, Plus, Trash2, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useStoryStore, type ImportResult, type StoryEntry } from '../store/storyStore'
import { relativeTime } from './relativeTime'

type Props = { opened: boolean; onClose: () => void }

function RenameInput({ story, onDone }: { story: StoryEntry; onDone: () => void }) {
  const rename = useStoryStore((state) => state.rename)
  const [draft, setDraft] = useState(story.title)
  const settled = useRef(false)

  const finish = (commit: boolean) => {
    if (settled.current) return
    settled.current = true
    if (commit) rename(story.id, draft)
    onDone()
  }

  return (
    <TextInput
      size="xs"
      autoFocus
      aria-label="Nouveau titre"
      value={draft}
      onChange={(event) => setDraft(event.currentTarget.value)}
      onFocus={(event) => event.currentTarget.select()}
      onBlur={() => finish(true)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') finish(true)
        if (event.key === 'Escape') finish(false)
      }}
      className="flex-1 px-3 py-1"
    />
  )
}

export function StoriesDrawer({ opened, onClose }: Props) {
  const stories = useStoryStore((state) => state.stories)
  const currentId = useStoryStore((state) => state.meta?.id)
  const refresh = useStoryStore((state) => state.refresh)
  const open = useStoryStore((state) => state.open)
  const create = useStoryStore((state) => state.create)
  const duplicate = useStoryStore((state) => state.duplicate)
  const remove = useStoryStore((state) => state.remove)
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<StoryEntry | null>(null)
  const exportStory = useStoryStore((state) => state.exportStory)
  const importFile = useStoryStore((state) => state.importFile)
  const importReplace = useStoryStore((state) => state.importReplace)
  const importAsCopy = useStoryStore((state) => state.importAsCopy)
  const [fileError, setFileError] = useState<string | null>(null)
  const [conflict, setConflict] = useState<Extract<ImportResult, { status: 'conflict' }> | null>(
    null,
  )

  // Vide le champ après chaque import : sinon re-choisir le même fichier ne déclenche rien.
  const resetFileInput = useRef<() => void>(null)

  const onImport = async (file: File | null) => {
    if (!file) return
    resetFileInput.current?.()
    setFileError(null)
    const result = await importFile(file)
    if (result.status === 'error') setFileError(result.error)
    else if (result.status === 'conflict') setConflict(result)
    else onClose()
  }

  const resolveConflict = (mode: 'replace' | 'copy') => {
    if (!conflict) return
    if (mode === 'replace') importReplace(conflict.document, conflict.repairs)
    else importAsCopy(conflict.document, conflict.repairs)
    setConflict(null)
    onClose()
  }

  const onExport = (id: string) => {
    const result = exportStory(id)
    setFileError(result.ok ? null : result.error)
  }

  useEffect(() => {
    if (opened) refresh()
  }, [opened, refresh])

  const openStory = (id: string) => {
    if (open(id)) onClose()
  }

  return (
    <>
      <Drawer opened={opened} onClose={onClose} title="Stories" size="sm">
        <div className="flex flex-col gap-3">
          <Button
            leftSection={<Plus size={16} />}
            variant="light"
            onClick={() => {
              create()
              onClose()
            }}
          >
            Nouvelle story
          </Button>
          <FileButton
            onChange={onImport}
            accept=".json,.egn,.dst,.svg,application/json,image/svg+xml"
            resetRef={resetFileInput}
          >
            {(props) => (
              <Button {...props} variant="default" leftSection={<Upload size={16} />}>
                Importer un fichier (DStory ou egon)
              </Button>
            )}
          </FileButton>
          {fileError && (
            <Alert
              color="red"
              variant="light"
              title="Import / export impossible"
              withCloseButton
              onClose={() => setFileError(null)}
            >
              {fileError}
            </Alert>
          )}
          <ul aria-label="Stories enregistrées" className="flex flex-col">
            {stories.map((story) => (
              <li key={story.id} className="flex items-center gap-1">
                {renamingId === story.id ? (
                  <RenameInput story={story} onDone={() => setRenamingId(null)} />
                ) : (
                  <NavLink
                    component="button"
                    label={story.title}
                    description={
                      story.error ? (
                        <span className="text-red-600 dark:text-red-400">{story.error}</span>
                      ) : (
                        relativeTime(story.updatedAt)
                      )
                    }
                    active={story.id === currentId}
                    disabled={story.error !== null}
                    onClick={() => openStory(story.id)}
                    className="flex-1 rounded-md"
                  />
                )}
                {/* returnFocus désactivé : sinon le champ « Renommer » perd le focus dès son ouverture. */}
                <Menu position="bottom-end" withinPortal returnFocus={false}>
                  <Menu.Target>
                    <ActionIcon variant="subtle" aria-label={`Actions pour ${story.title}`}>
                      <EllipsisVertical size={16} />
                    </ActionIcon>
                  </Menu.Target>
                  <Menu.Dropdown>
                    {story.error === null && (
                      <>
                        <Menu.Item
                          leftSection={<Pencil size={14} />}
                          onClick={() => setRenamingId(story.id)}
                        >
                          Renommer
                        </Menu.Item>
                        <Menu.Item
                          leftSection={<Copy size={14} />}
                          onClick={() => duplicate(story.id)}
                        >
                          Dupliquer
                        </Menu.Item>
                        <Menu.Item
                          leftSection={<Download size={14} />}
                          onClick={() => onExport(story.id)}
                        >
                          Exporter
                        </Menu.Item>
                      </>
                    )}
                    <Menu.Item
                      color="red"
                      leftSection={<Trash2 size={14} />}
                      onClick={() => setDeleting(story)}
                    >
                      Supprimer
                    </Menu.Item>
                  </Menu.Dropdown>
                </Menu>
              </li>
            ))}
          </ul>
        </div>
      </Drawer>

      <Modal
        opened={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Supprimer la story ?"
        centered
      >
        <Text size="sm">« {deleting?.title} » sera définitivement supprimée de ce navigateur.</Text>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="default" onClick={() => setDeleting(null)}>
            Annuler
          </Button>
          <Button
            color="red"
            onClick={() => {
              if (deleting) remove(deleting.id)
              setDeleting(null)
            }}
          >
            Supprimer
          </Button>
        </div>
      </Modal>

      <Modal
        opened={conflict !== null}
        onClose={() => setConflict(null)}
        title="Cette story existe déjà"
        centered
      >
        <Text size="sm">
          « {conflict?.existingTitle} » est déjà dans ce navigateur. Remplacer l’écrase par le
          contenu du fichier ; garder les deux ajoute le fichier comme nouvelle story.
        </Text>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="default" onClick={() => setConflict(null)}>
            Annuler
          </Button>
          <Button variant="light" onClick={() => resolveConflict('copy')}>
            Garder les deux
          </Button>
          <Button color="red" onClick={() => resolveConflict('replace')}>
            Remplacer
          </Button>
        </div>
      </Modal>
    </>
  )
}
