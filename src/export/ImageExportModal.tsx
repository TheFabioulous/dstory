import {
  Alert,
  Button,
  Modal,
  SegmentedControl,
  Switch,
  Text,
  useComputedColorScheme,
} from '@mantine/core'
import { useLocalStorage } from '@mantine/hooks'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  DEFAULT_IMAGE_OPTIONS,
  type ImageFormat,
  type ImageOptions,
  type ImageTheme,
} from './imageExport'
import { useImageExport } from './useImageExport'

type Props = { opened: boolean; onClose: () => void }

type SavedChoices = Pick<ImageOptions, 'format' | 'transparent'>

export function ImageExportModal({ opened, onClose }: Props) {
  // Format et fond : mémorisés pour la prochaine fois (confort par utilisateur).
  const [saved, setSaved] = useLocalStorage<SavedChoices>({
    key: 'dstory:image-export',
    defaultValue: { format: DEFAULT_IMAGE_OPTIONS.format, transparent: false },
    getInitialValueInEffect: false,
  })
  // Thème : par défaut celui affiché ; un choix explicite ne vaut que jusqu'à la fermeture.
  const screenTheme = useComputedColorScheme('light')
  const [chosenTheme, setChosenTheme] = useState<ImageTheme | null>(null)
  const theme = chosenTheme ?? screenTheme

  const options: ImageOptions = { format: saved.format, transparent: saved.transparent, theme }
  const { exportImage, busy } = useImageExport()
  const [error, setError] = useState<string | null>(null)
  const { t } = useTranslation()
  const update = (patch: Partial<ImageOptions>) => {
    if (patch.theme) setChosenTheme(patch.theme)
    const { theme: _theme, ...rest } = patch
    if (Object.keys(rest).length) setSaved({ ...saved, ...rest })
  }

  const close = () => {
    setChosenTheme(null)
    setError(null)
    onClose()
  }

  const onExport = async () => {
    setError(null)
    const failure = await exportImage(options)
    if (failure) setError(failure)
    else close()
  }

  return (
    <>
      <Modal opened={opened} onClose={close} title={t('imageExport.title')} centered>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <Text size="sm" className="font-medium">
              {t('imageExport.format')}
            </Text>
            <SegmentedControl
              fullWidth
              value={options.format}
              onChange={(value) => update({ format: value as ImageFormat })}
              data={[
                { label: 'PNG', value: 'png' },
                { label: 'SVG', value: 'svg' },
              ]}
            />
            {options.format === 'svg' && (
              <Text size="xs" className="text-gray-500 dark:text-gray-400">
                {t('imageExport.svgHint')}
              </Text>
            )}
          </div>
          <div className="flex flex-col gap-1">
            <Text size="sm" className="font-medium">
              {t('imageExport.theme')}
            </Text>
            <SegmentedControl
              fullWidth
              value={options.theme}
              onChange={(value) => update({ theme: value as ImageTheme })}
              data={[
                { label: t('imageExport.light'), value: 'light' },
                { label: t('imageExport.dark'), value: 'dark' },
              ]}
            />
          </div>
          <Switch
            label={t('imageExport.transparent')}
            description={t('imageExport.transparentHint')}
            checked={options.transparent}
            onChange={(event) => update({ transparent: event.currentTarget.checked })}
          />
          {error && (
            <Alert color="red" variant="light" title={t('imageExport.failed')}>
              {error}
            </Alert>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="default" onClick={close}>
              {t('common.cancel')}
            </Button>
            <Button onClick={onExport} loading={busy}>
              {t('common.export')}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
