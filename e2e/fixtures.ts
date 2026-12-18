/** Story DStory de test : trois activités numérotées, un cadre, une annotation, des caractéristiques. */
export const commandeStory = () => ({
  format: 'dstory',
  version: 1,
  id: 'e2e-commande',
  title: 'Commande de matériel',
  createdAt: '2026-12-01T09:00:00.000Z',
  updatedAt: '2026-12-01T09:30:00.000Z',
  characteristics: {
    granularity: 'coarse',
    time: 'asIs',
    purity: 'pure',
    start: 'Le client a besoin de matériel.',
    end: 'La facture est envoyée.',
  },
  actors: [
    { id: 'client', icon: 'person', label: 'Client', x: 100, y: 150 },
    { id: 'vendeur', icon: 'person', label: 'Vendeur', x: 500, y: 150, color: 'blue' },
  ],
  workObjects: [
    { id: 'commande', icon: 'document', label: 'Commande', x: 300, y: 50 },
    { id: 'facture', icon: 'document', label: 'Facture', x: 300, y: 300 },
  ],
  activities: [
    { id: 'a1', from: 'client', to: 'commande', number: 1, label: 'passe' },
    { id: 'a2', from: 'vendeur', to: 'commande', number: 2, label: 'valide' },
    { id: 'a3', from: 'vendeur', to: 'facture', number: 3, label: 'envoie', color: 'green' },
  ],
  groups: [{ id: 'g1', label: 'Boutique', x: 380, y: 0, width: 260, height: 380, color: 'teal' }],
  annotations: [{ id: 'n1', text: 'Sous 48 h', x: 620, y: 420, color: 'violet' }],
  associations: [{ id: 'as1', from: 'n1', to: 'facture' }],
})
