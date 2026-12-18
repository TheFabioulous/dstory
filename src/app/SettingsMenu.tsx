import {
  ActionIcon,
  Menu,
  Tooltip,
  useMantineColorScheme,
  type MantineColorScheme,
} from '@mantine/core'
import { Check, Grid3x3, Monitor, Moon, Settings, Sun } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LANGUAGES, currentLanguage } from '../i18n'
import { usePreferencesStore } from '../store/preferencesStore'

const THEMES: { value: MantineColorScheme; icon: typeof Sun }[] = [
  { value: 'light', icon: Sun },
  { value: 'dark', icon: Moon },
  { value: 'auto', icon: Monitor },
]

/** Coche de l'option en cours. */
const checked = (on: boolean) => (on ? <Check size={14} /> : null)

/** Réglages de l'interface : thème, langue, grille magnétique (retenus dans le navigateur). */
export function SettingsMenu() {
  const { t, i18n } = useTranslation()
  const { colorScheme, setColorScheme } = useMantineColorScheme()
  const language = currentLanguage()
  const snapToGrid = usePreferencesStore((state) => state.snapToGrid)
  const toggleSnapToGrid = usePreferencesStore((state) => state.toggleSnapToGrid)
  const [opened, setOpened] = useState(false)

  return (
    <Menu position="bottom-end" withinPortal width={220} opened={opened} onChange={setOpened}>
      <Menu.Target>
        {/* Pas d'infobulle par-dessus le menu ouvert. */}
        <Tooltip label={t('settings.button')} disabled={opened}>
          <ActionIcon variant="subtle" size="lg" aria-label={t('settings.button')}>
            <Settings size={18} />
          </ActionIcon>
        </Tooltip>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Label>{t('settings.theme')}</Menu.Label>
        {THEMES.map(({ value, icon: Icon }) => (
          <Menu.Item
            key={value}
            leftSection={<Icon size={14} />}
            rightSection={checked(colorScheme === value)}
            aria-current={colorScheme === value}
            onClick={() => setColorScheme(value)}
          >
            {t(`settings.${value}`)}
          </Menu.Item>
        ))}
        <Menu.Divider />
        <Menu.Label>{t('settings.language')}</Menu.Label>
        {LANGUAGES.map(({ code, label }) => (
          <Menu.Item
            key={code}
            lang={code}
            rightSection={checked(code === language)}
            aria-current={code === language}
            onClick={() => void i18n.changeLanguage(code)}
          >
            {label}
          </Menu.Item>
        ))}
        <Menu.Divider />
        <Menu.Label>{t('settings.canvas')}</Menu.Label>
        <Menu.Item
          leftSection={<Grid3x3 size={14} />}
          rightSection={checked(snapToGrid)}
          aria-current={snapToGrid}
          closeMenuOnClick={false}
          onClick={toggleSnapToGrid}
        >
          {t('settings.snapGrid')}
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  )
}
