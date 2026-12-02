import { MantineProvider } from '@mantine/core'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Traductions d'abord : les messages et libellés par défaut en dépendent.
import './i18n'
import './index.css'
import App from './App.tsx'
import { requestPersistentStorage } from './persistence/persistentStorage'
import { useStoryStore } from './store/storyStore'

// Ouvre la dernière story (ou en crée une) avant le premier rendu.
useStoryStore.getState().init()

// Protège la bibliothèque d'un effacement automatique par le navigateur (sans bloquer le démarrage).
void requestPersistentStorage().then((persisted) =>
  useStoryStore.getState().setPersisted(persisted),
)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MantineProvider defaultColorScheme="auto">
      <App />
    </MantineProvider>
  </StrictMode>,
)
