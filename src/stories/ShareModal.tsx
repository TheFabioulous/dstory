import { Alert, Button, CopyButton, Loader, Modal, Text, TextInput } from '@mantine/core'
import { Check, Copy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LONG_LINK_LENGTH } from '../persistence/shareLink'
import { useStoryStore } from '../store/storyStore'

/**
 * Lien de partage d'une story (`storyId`, ou par défaut celle affichée) : lien à copier, sa
 * longueur, et ce qu'il faut savoir (le contenu est dans le lien, jamais envoyé à un serveur).
 */
export function ShareModal({
  opened,
  onClose,
  storyId,
}: {
  opened: boolean
  onClose: () => void
  storyId?: string
}) {
  const { t } = useTranslation()
  return (
    <Modal opened={opened} onClose={onClose} title={t('share.title')} centered size="lg">
      {/* Monté à chaque ouverture : le lien reflète l'état actuel de la story. */}
      {opened && <ShareLink storyId={storyId} />}
    </Modal>
  )
}

function ShareLink({ storyId }: { storyId?: string }) {
  const { t } = useTranslation()
  const createShareLink = useStoryStore((state) => state.createShareLink)
  const [result, setResult] = useState<{ link: string } | { error: string } | null>(null)

  useEffect(() => {
    let cancelled = false
    void createShareLink(storyId).then((created) => {
      if (!cancelled) setResult(created.ok ? { link: created.value } : { error: created.error })
    })
    return () => {
      cancelled = true
    }
  }, [createShareLink, storyId])

  if (!result) {
    return (
      <div className="flex items-center gap-2">
        <Loader size="xs" />
        <Text size="sm">{t('share.preparing')}</Text>
      </div>
    )
  }
  if ('error' in result) {
    return (
      <Alert color="red" variant="light">
        {result.error}
      </Alert>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <TextInput
        readOnly
        data-autofocus
        aria-label={t('share.link')}
        value={result.link}
        onFocus={(event) => event.currentTarget.select()}
        description={t('share.length', { count: result.link.length })}
      />
      {result.link.length > LONG_LINK_LENGTH && (
        <Alert color="yellow" variant="light">
          {t('share.long')}
        </Alert>
      )}
      <Text size="xs" c="dimmed">
        {t('share.privacy')}
      </Text>
      <div className="flex justify-end">
        <CopyButton value={result.link}>
          {({ copied, copy }) => (
            <Button
              onClick={copy}
              color={copied ? 'teal' : undefined}
              leftSection={copied ? <Check size={16} /> : <Copy size={16} />}
            >
              {copied ? t('share.copied') : t('share.copy')}
            </Button>
          )}
        </CopyButton>
      </div>
    </div>
  )
}
