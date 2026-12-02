import type { TFunction } from 'i18next'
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
import {
  ArrowLeft,
  Copy,
  Download,
  EllipsisVertical,
  Folder as FolderIcon,
  FolderInput,
  FolderMinus,
  FolderPlus,
  Pencil,
  Plus,
  Share2,
  Trash2,
  Upload,
} from 'lucide-react'
import { useEffect, useRef, useState, type DragEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { Folder } from '../persistence/storyRepository'
import { useStoryStore, type ImportResult, type StoryEntry } from '../store/storyStore'
import { CharacteristicBadges } from '../app/CharacteristicBadges'
import { BackupSection } from './BackupSection'
import { ShareModal } from './ShareModal'
import { relativeTime } from './relativeTime'

type Props = { opened: boolean; onClose: () => void }

/** Type glissé d'une story vers un dossier (ou vers « Toutes les stories »). */
const STORY_DRAG_MIME = 'application/x-dstory-story'

/** Champ de renommage en place (story ou dossier). */
function InlineRename({
  label,
  initial,
  onCommit,
  onDone,
}: {
  label: string
  initial: string
  onCommit: (value: string) => void
  onDone: () => void
}) {
  const [draft, setDraft] = useState(initial)
  const settled = useRef(false)

  const finish = (commit: boolean) => {
    if (settled.current) return
    settled.current = true
    if (commit) onCommit(draft)
    onDone()
  }

  return (
    <TextInput
      size="xs"
      autoFocus
      aria-label={label}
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

/** Cible de dépôt d'une story glissée : `onDropStory` reçoit l'id de la story. */
function useStoryDrop(onDropStory: (storyId: string) => void) {
  const [over, setOver] = useState(false)
  return {
    over,
    handlers: {
      onDragOver: (event: DragEvent) => {
        if (!event.dataTransfer.types.includes(STORY_DRAG_MIME)) return
        event.preventDefault()
        event.dataTransfer.dropEffect = 'move'
        setOver(true)
      },
      onDragLeave: () => setOver(false),
      onDrop: (event: DragEvent) => {
        setOver(false)
        const storyId = event.dataTransfer.getData(STORY_DRAG_MIME)
        if (!storyId) return
        event.preventDefault()
        onDropStory(storyId)
      },
    },
  }
}

function FolderRow({
  folder,
  count,
  renaming,
  onOpen,
  onRename,
  onRenameDone,
  onDelete,
}: {
  folder: Folder
  count: number
  renaming: boolean
  onOpen: () => void
  onRename: () => void
  onRenameDone: () => void
  onDelete: () => void
}) {
  const { t } = useTranslation()
  const renameFolder = useStoryStore((state) => state.renameFolder)
  const moveStory = useStoryStore((state) => state.moveStory)
  const drop = useStoryDrop((storyId) => moveStory(storyId, folder.id))

  return (
    <li
      {...drop.handlers}
      className={`flex items-center gap-1 rounded-md ${drop.over ? 'ring-2 ring-blue-500' : ''}`}
    >
      {renaming ? (
        <InlineRename
          label={t('stories.folderName')}
          initial={folder.name}
          onCommit={(name) => renameFolder(folder.id, name)}
          onDone={onRenameDone}
        />
      ) : (
        <NavLink
          component="button"
          label={folder.name}
          description={count ? t('stories.storyCount', { count }) : t('stories.empty')}
          leftSection={<FolderIcon size={18} />}
          onClick={onOpen}
          className="flex-1 rounded-md"
        />
      )}
      <Menu position="bottom-end" withinPortal returnFocus={false}>
        <Menu.Target>
          <ActionIcon
            variant="subtle"
            aria-label={t('stories.folderActions', { name: folder.name })}
          >
            <EllipsisVertical size={16} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item leftSection={<Pencil size={14} />} onClick={onRename}>
            {t('common.rename')}
          </Menu.Item>
          <Menu.Item color="red" leftSection={<Trash2 size={14} />} onClick={onDelete}>
            {t('common.delete')}
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
    </li>
  )
}

export function StoriesDrawer({ opened, onClose }: Props) {
  const { t } = useTranslation()
  const stories = useStoryStore((state) => state.stories)
  const folders = useStoryStore((state) => state.folders)
  const currentId = useStoryStore((state) => state.meta?.id)
  const refresh = useStoryStore((state) => state.refresh)
  const open = useStoryStore((state) => state.open)
  const create = useStoryStore((state) => state.create)
  const rename = useStoryStore((state) => state.rename)
  const duplicate = useStoryStore((state) => state.duplicate)
  const remove = useStoryStore((state) => state.remove)
  const createFolder = useStoryStore((state) => state.createFolder)
  const removeFolder = useStoryStore((state) => state.removeFolder)
  const moveStory = useStoryStore((state) => state.moveStory)
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<StoryEntry | null>(null)
  const [deletingFolder, setDeletingFolder] = useState<Folder | null>(null)
  /** Story dont on affiche le lien de partage. */
  const [sharingId, setSharingId] = useState<string | null>(null)
  const exportStory = useStoryStore((state) => state.exportStory)
  const importFile = useStoryStore((state) => state.importFile)
  const importReplace = useStoryStore((state) => state.importReplace)
  const importAsCopy = useStoryStore((state) => state.importAsCopy)
  const [fileError, setFileError] = useState<string | null>(null)
  /** Bilan de la dernière restauration de sauvegarde. */
  const [restored, setRestored] = useState<Extract<ImportResult, { status: 'library' }> | null>(
    null,
  )
  const [conflict, setConflict] = useState<Extract<ImportResult, { status: 'conflict' }> | null>(
    null,
  )
  /** Dossier affiché dans la liste (`null` : racine, avec les dossiers et les stories sans dossier). */
  const [folderId, setFolderId] = useState<string | null>(null)
  // À chaque ouverture, la liste s'ouvre sur le dossier de la story courante (état ajusté pendant
  // le rendu, sans effet ; la navigation reste ensuite libre).
  const [wasOpened, setWasOpened] = useState(opened)
  if (opened !== wasOpened) {
    setWasOpened(opened)
    if (opened) setFolderId(stories.find((story) => story.id === currentId)?.folderId ?? null)
  }
  const folder = folders.find((f) => f.id === folderId) ?? null
  // Dossier réellement affiché (un dossier supprimé ramène à la racine).
  const viewId = folder?.id ?? null

  // Vide le champ après chaque import : sinon re-choisir le même fichier ne déclenche rien.
  const resetFileInput = useRef<() => void>(null)

  const onImport = async (file: File | null) => {
    if (!file) return
    resetFileInput.current?.()
    setFileError(null)
    setRestored(null)
    const result = await importFile(file, viewId)
    if (result.status === 'error') setFileError(result.error)
    else if (result.status === 'conflict') setConflict(result)
    // Sauvegarde restaurée : on reste sur la liste pour voir le bilan et les stories ajoutées.
    else if (result.status === 'library') setRestored(result)
    else onClose()
  }

  const resolveConflict = (mode: 'replace' | 'copy') => {
    if (!conflict) return
    if (mode === 'replace') importReplace(conflict.document, conflict.repairs, undefined, viewId)
    else importAsCopy(conflict.document, conflict.repairs, viewId)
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

  const newFolder = () => {
    const id = createFolder(t('defaults.newFolder'))
    if (id) setRenamingId(id)
  }

  const moveToNewFolder = (storyId: string) => {
    const id = createFolder(t('defaults.newFolder'))
    if (!id) return
    moveStory(storyId, id)
    setFolderId(null)
    setRenamingId(id)
  }

  const shown = stories.filter((story) => (story.folderId ?? null) === viewId)
  const countIn = (id: string) => stories.filter((story) => story.folderId === id).length
  const backDrop = useStoryDrop((storyId) => moveStory(storyId, null))

  return (
    <>
      <Drawer opened={opened} onClose={onClose} title={t('stories.title')} size="sm">
        <div className="flex flex-col gap-3">
          <Button
            leftSection={<Plus size={16} />}
            variant="light"
            onClick={() => {
              create(viewId)
              onClose()
            }}
          >
            {folder ? t('stories.newStoryIn', { name: folder.name }) : t('stories.newStory')}
          </Button>
          <FileButton
            onChange={onImport}
            accept=".json,.egn,.dst,.svg,application/json,image/svg+xml"
            resetRef={resetFileInput}
          >
            {(props) => (
              <Button {...props} variant="default" leftSection={<Upload size={16} />}>
                {t('stories.importFile')}
              </Button>
            )}
          </FileButton>
          {!folder && (
            <Button variant="default" leftSection={<FolderPlus size={16} />} onClick={newFolder}>
              {t('stories.newFolder')}
            </Button>
          )}
          {fileError && (
            <Alert
              color="red"
              variant="light"
              title={t('stories.fileError')}
              withCloseButton
              onClose={() => setFileError(null)}
            >
              {fileError}
            </Alert>
          )}

          {restored && (
            <Alert
              color="green"
              variant="light"
              title={t('library.restored')}
              withCloseButton
              onClose={() => setRestored(null)}
            >
              {restoreSummary(restored, t)}
            </Alert>
          )}

          {folder && (
            <div
              {...backDrop.handlers}
              className={`flex items-center gap-2 rounded-md ${backDrop.over ? 'ring-2 ring-blue-500' : ''}`}
            >
              <Button
                variant="subtle"
                size="compact-sm"
                leftSection={<ArrowLeft size={14} />}
                onClick={() => setFolderId(null)}
              >
                {t('stories.allStories')}
              </Button>
              <Text size="sm" c="dimmed">
                /
              </Text>
              <FolderIcon size={16} aria-hidden />
              <Text size="sm" className="truncate font-medium">
                {folder.name}
              </Text>
            </div>
          )}

          {!folder && folders.length > 0 && (
            <ul aria-label={t('stories.folders')} className="flex flex-col">
              {folders.map((f) => (
                <FolderRow
                  key={f.id}
                  folder={f}
                  count={countIn(f.id)}
                  renaming={renamingId === f.id}
                  onOpen={() => setFolderId(f.id)}
                  onRename={() => setRenamingId(f.id)}
                  onRenameDone={() => setRenamingId(null)}
                  onDelete={() => setDeletingFolder(f)}
                />
              ))}
            </ul>
          )}

          <ul aria-label={t('stories.saved')} className="flex flex-col">
            {shown.map((story) => (
              <li
                key={story.id}
                draggable={renamingId !== story.id}
                onDragStart={(event) => {
                  event.dataTransfer.setData(STORY_DRAG_MIME, story.id)
                  event.dataTransfer.effectAllowed = 'move'
                }}
                className="flex items-center gap-1"
              >
                {renamingId === story.id ? (
                  <InlineRename
                    label={t('stories.newTitle')}
                    initial={story.title}
                    onCommit={(title) => rename(story.id, title)}
                    onDone={() => setRenamingId(null)}
                  />
                ) : (
                  <NavLink
                    component="button"
                    label={story.title}
                    description={
                      story.error ? (
                        <span className="text-red-600 dark:text-red-400">{story.error}</span>
                      ) : (
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          {relativeTime(story.updatedAt)}
                          <CharacteristicBadges characteristics={story.characteristics} size="xs" />
                        </span>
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
                    <ActionIcon
                      variant="subtle"
                      aria-label={t('stories.storyActions', { title: story.title })}
                    >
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
                          {t('common.rename')}
                        </Menu.Item>
                        <Menu.Item
                          leftSection={<Copy size={14} />}
                          onClick={() => duplicate(story.id)}
                        >
                          {t('stories.duplicate')}
                        </Menu.Item>
                        <Menu.Item
                          leftSection={<Download size={14} />}
                          onClick={() => onExport(story.id)}
                        >
                          {t('common.export')}
                        </Menu.Item>
                        <Menu.Item
                          leftSection={<Share2 size={14} />}
                          onClick={() => setSharingId(story.id)}
                        >
                          {t('share.copyLink')}
                        </Menu.Item>
                      </>
                    )}
                    <Menu.Sub>
                      <Menu.Sub.Target>
                        <Menu.Sub.Item leftSection={<FolderInput size={14} />}>
                          {t('stories.moveTo')}
                        </Menu.Sub.Item>
                      </Menu.Sub.Target>
                      <Menu.Sub.Dropdown>
                        {story.folderId && (
                          <Menu.Item
                            leftSection={<FolderMinus size={14} />}
                            onClick={() => moveStory(story.id, null)}
                          >
                            {t('stories.noFolder')}
                          </Menu.Item>
                        )}
                        {folders
                          .filter((f) => f.id !== story.folderId)
                          .map((f) => (
                            <Menu.Item
                              key={f.id}
                              leftSection={<FolderIcon size={14} />}
                              onClick={() => moveStory(story.id, f.id)}
                            >
                              {f.name}
                            </Menu.Item>
                          ))}
                        <Menu.Divider />
                        <Menu.Item
                          leftSection={<FolderPlus size={14} />}
                          onClick={() => moveToNewFolder(story.id)}
                        >
                          {t('stories.newFolderEllipsis')}
                        </Menu.Item>
                      </Menu.Sub.Dropdown>
                    </Menu.Sub>
                    <Menu.Item
                      color="red"
                      leftSection={<Trash2 size={14} />}
                      onClick={() => setDeleting(story)}
                    >
                      {t('common.delete')}
                    </Menu.Item>
                  </Menu.Dropdown>
                </Menu>
              </li>
            ))}
          </ul>
          {shown.length === 0 && (
            <Text size="sm" c="dimmed" className="text-center">
              {folder ? t('stories.emptyFolder') : t('stories.emptyRoot')}
            </Text>
          )}
          <BackupSection />
        </div>
      </Drawer>

      <Modal
        opened={deleting !== null}
        onClose={() => setDeleting(null)}
        title={t('stories.deleteTitle')}
        centered
      >
        <Text size="sm">{t('stories.deleteText', { title: deleting?.title })}</Text>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="default" onClick={() => setDeleting(null)}>
            {t('common.cancel')}
          </Button>
          <Button
            color="red"
            onClick={() => {
              if (deleting) remove(deleting.id)
              setDeleting(null)
            }}
          >
            {t('common.delete')}
          </Button>
        </div>
      </Modal>

      <ShareModal
        opened={sharingId !== null}
        onClose={() => setSharingId(null)}
        storyId={sharingId ?? undefined}
      />

      <DeleteFolderModal
        folder={deletingFolder}
        count={deletingFolder ? countIn(deletingFolder.id) : 0}
        onClose={() => setDeletingFolder(null)}
        onConfirm={(withStories) => {
          if (deletingFolder) {
            removeFolder(deletingFolder.id, withStories)
            if (viewId === deletingFolder.id) setFolderId(null)
          }
          setDeletingFolder(null)
        }}
      />

      <Modal
        opened={conflict !== null}
        onClose={() => setConflict(null)}
        title={t('stories.conflictTitle')}
        centered
      >
        <Text size="sm">{t('stories.conflictText', { title: conflict?.existingTitle })}</Text>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="default" onClick={() => setConflict(null)}>
            {t('common.cancel')}
          </Button>
          <Button variant="light" onClick={() => resolveConflict('copy')}>
            {t('stories.keepBoth')}
          </Button>
          <Button color="red" onClick={() => resolveConflict('replace')}>
            {t('common.replace')}
          </Button>
        </div>
      </Modal>
    </>
  )
}

/** Suppression d'un dossier : ses stories sont gardées (sans dossier) ou supprimées avec lui. */
function DeleteFolderModal({
  folder,
  count,
  onClose,
  onConfirm,
}: {
  folder: Folder | null
  count: number
  onClose: () => void
  onConfirm: (withStories: boolean) => void
}) {
  const { t } = useTranslation()
  return (
    <Modal
      opened={folder !== null}
      onClose={onClose}
      title={t('stories.deleteFolderTitle')}
      centered
    >
      <Text size="sm">
        {count === 0
          ? t('stories.deleteFolderEmpty', { name: folder?.name })
          : t('stories.deleteFolderText', { name: folder?.name, count })}
      </Text>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <Button variant="default" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        {count === 0 ? (
          <Button color="red" onClick={() => onConfirm(false)}>
            {t('common.delete')}
          </Button>
        ) : (
          <>
            <Button variant="light" onClick={() => onConfirm(false)}>
              {t('stories.keepStories', { count })}
            </Button>
            <Button color="red" onClick={() => onConfirm(true)}>
              {t('stories.deleteStoriesToo', { count })}
            </Button>
          </>
        )}
      </div>
    </Modal>
  )
}

/** « 3 stories ajoutées · 1 mise à jour · 2 dossiers ajoutés » (seulement ce qui n'est pas nul). */
function restoreSummary(
  { summary, skipped }: Extract<ImportResult, { status: 'library' }>,
  t: TFunction,
) {
  const parts = [
    summary.added && t('library.added', { count: summary.added }),
    summary.updated && t('library.updated', { count: summary.updated }),
    summary.unchanged && t('library.unchanged', { count: summary.unchanged }),
    summary.foldersAdded && t('library.foldersAdded', { count: summary.foldersAdded }),
    skipped && t('library.skipped', { count: skipped }),
  ]
  return parts.filter(Boolean).join(' · ')
}
