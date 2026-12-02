/**
 * Demande au navigateur de ne pas effacer de lui-même les données du site (stockage persistant).
 * Chrome et Safari décident sans rien afficher ; Firefox peut demander l'autorisation.
 * Renvoie l'état obtenu, ou `null` si le navigateur ne le gère pas.
 */
export async function requestPersistentStorage(): Promise<boolean | null> {
  const storage = typeof navigator === 'undefined' ? undefined : navigator.storage
  if (!storage?.persist || !storage.persisted) return null
  try {
    if (await storage.persisted()) return true
    return await storage.persist()
  } catch {
    return null
  }
}
