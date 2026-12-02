import { useEffect } from 'react'
import i18n from '../i18n'
import { sharedToken } from '../persistence/shareLink'
import { useStoryStore } from '../store/storyStore'

/** Retire `#story=…` de l'adresse, sans ajouter d'entrée à l'historique. */
const clearShareHash = () =>
  history.replaceState(null, '', `${location.pathname}${location.search}`)

/**
 * Ouvre en aperçu la story d'un lien de partage (au chargement, ou si l'adresse change dans un
 * onglet déjà ouvert). Quand on quitte l'aperçu (enregistrement, fermeture, autre story), le
 * fragment est retiré de l'adresse : recharger la page ne rouvre pas l'aperçu.
 */
export function useSharedLink() {
  useEffect(() => {
    const openFromHash = async () => {
      const token = sharedToken(location.hash)
      if (!token) return
      const result = await useStoryStore.getState().viewShared(token)
      if (!result.ok) {
        clearShareHash()
        useStoryStore.setState({
          notice: { title: i18n.t('share.invalidTitle'), message: result.error },
        })
      }
    }
    void openFromHash()
    window.addEventListener('hashchange', openFromHash)
    const stop = useStoryStore.subscribe((state, previous) => {
      if (previous.shared && !state.shared && sharedToken(location.hash)) clearShareHash()
    })
    return () => {
      window.removeEventListener('hashchange', openFromHash)
      stop()
    }
  }, [])
}
