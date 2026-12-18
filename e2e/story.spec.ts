import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { commandeStory } from './fixtures'
import {
  activityLabels,
  connect,
  dropFromPalette,
  element,
  elements,
  importFile,
  openApp,
  openStories,
  renameElement,
  storyTitle,
  waitSaved,
} from './helpers'

test.beforeEach(async ({ page }) => openApp(page))

async function loadCommande(page: Page) {
  await importFile(page, 'commande.dstory.json', commandeStory())
  await expect(storyTitle(page)).toHaveText('Commande de matériel')
}

/** Encart du replay : phrase de début ou de fin. */
const replayCard = (page: Page) => page.getByRole('status').filter({ hasText: /^(Début|Fin)/ })

/** Encart du replay pendant une étape du récit : la phrase de l'étape. */
const stepCard = (page: Page) => page.getByRole('status').filter({ hasText: /^(Client|Vendeur)/ })

const characteristicsCard = (page: Page) =>
  page.getByRole('region', { name: 'Caractéristiques de la story' })

test.describe('caractéristiques', () => {
  test('les saisit, les affiche sur le canvas et les conserve', async ({ page }) => {
    await expect(characteristicsCard(page)).toContainText('Aucune caractéristique')
    await page.getByRole('button', { name: 'Modifier les caractéristiques' }).click()
    const modal = page.getByRole('dialog', { name: 'Caractéristiques de la story' })
    await modal.getByText('Fine', { exact: true }).click()
    await expect(modal.getByText('Un zoom sur une étape précise.')).toBeVisible()
    await modal.getByText('To-be', { exact: true }).click()
    await modal.getByText('Digitalisée', { exact: true }).click()
    await modal.getByRole('textbox', { name: 'Début' }).fill('Un colis arrive.')
    await modal.getByRole('textbox', { name: 'Fin' }).fill('Le colis est rangé.')
    await modal.getByRole('button', { name: 'Appliquer' }).click()

    const card = characteristicsCard(page)
    for (const text of [
      'Fine',
      'To-be',
      'Digitalisée',
      'Un colis arrive.',
      'Le colis est rangé.',
    ]) {
      await expect(card).toContainText(text)
    }
    await waitSaved(page)
    await page.reload()
    await expect(characteristicsCard(page)).toContainText('Digitalisée')

    // Visibles aussi dans la liste des stories.
    const drawer = await openStories(page)
    await expect(drawer.getByText('To-be')).toBeVisible()
  })

  test('Annuler ne change rien', async ({ page }) => {
    await page.getByRole('button', { name: 'Modifier les caractéristiques' }).click()
    const modal = page.getByRole('dialog', { name: 'Caractéristiques de la story' })
    await modal.getByText('Grossière', { exact: true }).click()
    await modal.getByRole('button', { name: 'Annuler' }).click()
    await expect(characteristicsCard(page)).toContainText('Aucune caractéristique')
  })
})

test.describe('replay', () => {
  test('raconte la story du début à la fin, en lecture seule', async ({ page }) => {
    await loadCommande(page)
    await page.getByRole('button', { name: 'Replay de la story' }).click()

    // Début : la phrase de départ, aucun élément encore.
    await expect(replayCard(page)).toHaveText('DébutLe client a besoin de matériel.')
    await expect(elements(page)).toHaveCount(0)

    await page.keyboard.press('ArrowRight')
    await expect(page.getByText('Étape 1 / 3')).toBeVisible()
    await expect(stepCard(page)).toHaveText('Client passe Commande.')
    await expect(elements(page)).toHaveCount(2)
    await expect(activityLabels(page)).toHaveText(['passe'])

    await page.getByRole('button', { name: 'Étape suivante' }).click()
    await expect(page.getByText('Étape 2 / 3')).toBeVisible()
    await expect(stepCard(page)).toHaveText('Vendeur valide Commande.')
    await expect(elements(page)).toHaveCount(3)

    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    await expect(replayCard(page)).toHaveText('FinLa facture est envoyée.')
    await expect(elements(page)).toHaveCount(4)

    await page.keyboard.press('ArrowLeft')
    await expect(page.getByText('Étape 3 / 3')).toBeVisible()

    // Lecture seule : pas de barre d'édition, pas de modification.
    await element(page, 'Client').click()
    await expect(page.getByRole('button', { name: 'Connecter' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Modifier les caractéristiques' })).toHaveCount(0)
    await page.keyboard.press('ControlOrMeta+z')
    await expect(elements(page)).toHaveCount(4)

    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: 'Replay de la story' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Modifier les caractéristiques' })).toBeVisible()
  })

  test('indisponible sans activité numérotée', async ({ page }) => {
    await dropFromPalette(page, 'Personne', 300, 250)
    await expect(
      page.getByRole('button', { name: 'Replay : aucune activité numérotée' }),
    ).toBeDisabled()
  })
})

test.describe('texte de la story', () => {
  test('raconte la story en phrases, à copier ou télécharger en Markdown', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await loadCommande(page)
    await page.getByRole('button', { name: 'Texte de la story' }).click()
    const modal = page.getByRole('dialog', { name: 'Texte de la story' })
    await expect(modal.getByRole('list', { name: 'Étapes' }).getByRole('listitem')).toHaveText([
      'Client passe Commande.',
      'Vendeur valide Commande.',
      'Vendeur envoie Facture.',
    ])
    await expect(modal).toContainText('Début : Le client a besoin de matériel.')

    // À gauche, le dictionnaire : acteurs et objets triés par nom.
    const glossary = modal.getByRole('region', { name: 'Dictionnaire' })
    await expect(glossary.getByRole('list', { name: 'Acteurs' }).getByRole('listitem')).toHaveText([
      /^Client/,
      /^Vendeur/,
    ])
    await expect(
      glossary.getByRole('list', { name: 'Objets de travail' }).getByRole('listitem'),
    ).toHaveText([/^Commande/, /^Facture/])

    await modal.getByRole('button', { name: 'Copier le texte' }).click()
    await expect(modal.getByRole('button', { name: 'Texte copié' })).toBeVisible()
    const copied = await page.evaluate(() => navigator.clipboard.readText())
    expect(copied).toContain('Commande de matériel\n')
    expect(copied).toContain('1. Client passe Commande.\n2. Vendeur valide Commande.')

    const download = page.waitForEvent('download')
    await modal.getByRole('button', { name: 'Télécharger en Markdown' }).click()
    const file = await download
    expect(file.suggestedFilename()).toMatch(/\.md$/)
    const markdown = await readFile((await file.path())!, 'utf8')
    expect(markdown).toContain('# Commande de matériel')
    expect(markdown).toContain('**Granularité** : Grossière')
    expect(markdown).toContain('3. Vendeur envoie Facture.')
    expect(markdown).toContain('**Fin** : La facture est envoyée.')
    // Groupes, notes et schéma (PNG intégré, activé par défaut).
    expect(markdown).toContain('## Groupes\n\n- **Boutique** : Vendeur')
    expect(markdown).toContain('## Notes\n\n- **Facture** : Sous 48 h')
    expect(markdown).toMatch(/\n!\[Schéma\]\(data:image\/png;base64,[A-Za-z0-9+/=]{1000,}\)\n/)
    await expect(modal.getByRole('list', { name: 'Groupes' })).toHaveText('Boutique : Vendeur')
    await expect(modal.getByRole('list', { name: 'Notes' })).toHaveText('Facture : Sous 48 h')

    // Sans le schéma.
    await modal
      .getByRole('switch', { name: /Inclure le schéma/ })
      .setChecked(false, { force: true })
    const withoutDiagram = page.waitForEvent('download')
    await modal.getByRole('button', { name: 'Télécharger en Markdown' }).click()
    const plain = await readFile((await (await withoutDiagram).path())!, 'utf8')
    expect(plain).not.toContain('![Schéma]')
    expect(plain).toContain('## Notes')
  })

  test('suit les modifications du diagramme', async ({ page }) => {
    await page.getByRole('button', { name: 'Texte de la story' }).click()
    const modal = page.getByRole('dialog', { name: 'Texte de la story' })
    await expect(modal).toContainText('Pas encore de phrase')
    await page.keyboard.press('Escape')

    await dropFromPalette(page, 'Personne', 200, 250)
    await dropFromPalette(page, 'Document', 600, 250)
    await renameElement(page, elements(page).nth(0), 'Client')
    await renameElement(page, elements(page).nth(1), 'Devis')
    await connect(page, element(page, 'Client'), element(page, 'Devis'), 'demande')
    await page.getByRole('button', { name: 'Texte de la story' }).click()
    await expect(modal.getByRole('list', { name: 'Étapes' }).getByRole('listitem')).toHaveText([
      'Client demande Devis.',
    ])
    await expect(modal.getByRole('list', { name: 'Objets de travail' })).toContainText('Devis')
  })
})

test.describe('définitions du dictionnaire', () => {
  async function define(page: Page, name: string, text: string) {
    const modal = page.getByRole('dialog', { name: 'Texte de la story' })
    await modal.getByRole('button', { name: `Ajouter une définition à ${name}` }).click()
    const field = modal.getByRole('textbox', { name: `Définition de ${name}` })
    await field.fill(text)
    await field.press('Enter')
    return modal
  }

  test('saisit une définition, la retrouve partout et la conserve', async ({ page }) => {
    await loadCommande(page)
    await page.getByRole('button', { name: 'Texte de la story' }).click()
    const modal = await define(page, 'Commande', 'Demande d’achat validée par le client.')
    const commande = modal
      .getByRole('list', { name: 'Objets de travail' })
      .getByRole('listitem')
      .first()
    await expect(commande).toContainText('Demande d’achat validée par le client.')

    // Dans le Markdown, en fin de texte.
    const download = page.waitForEvent('download')
    await modal.getByRole('button', { name: 'Télécharger en Markdown' }).click()
    const markdown = await readFile((await (await download).path())!, 'utf8')
    expect(markdown).toContain(
      '## Dictionnaire\n\n- **Commande** : Demande d’achat validée par le client.',
    )

    // Modifiable, puis Échap annule sans fermer la fenêtre.
    await commande.hover()
    await modal.getByRole('button', { name: 'Modifier la définition de Commande' }).click()
    await modal.getByRole('textbox', { name: 'Définition de Commande' }).fill('Brouillon')
    await page.keyboard.press('Escape')
    await expect(modal).toBeVisible()
    await expect(commande).toContainText('Demande d’achat validée par le client.')
    await page.keyboard.press('Escape')

    // En infobulle sur le canvas, et conservée au rechargement.
    await waitSaved(page)
    await page.reload()
    await element(page, 'Commande').getByText('Commande').hover()
    await expect(page.getByRole('tooltip')).toHaveText('Demande d’achat validée par le client.')
  })

  test('se saisit et se modifie sous les icônes de l’élément sélectionné', async ({ page }) => {
    await loadCommande(page)
    await element(page, 'Facture').click()
    await page.getByRole('button', { name: 'Ajouter une définition à Facture' }).click()
    const field = page.getByRole('textbox', { name: 'Définition de Facture' })
    await field.fill('Montant dû par le client.')
    await field.press('Enter')
    const current = page.getByRole('button', { name: 'Modifier la définition de Facture' })
    await expect(current).toHaveText('Montant dû par le client.')

    // Un clic sur la définition la modifie ; Suppr pendant la saisie n'efface pas l'élément.
    await current.click()
    await field.press('End')
    await field.press('Backspace')
    await field.pressSequentially(' (TTC).')
    await field.press('Enter')
    await expect(current).toHaveText('Montant dû par le client (TTC).')
    await expect(elements(page)).toHaveCount(4)

    await page.getByRole('button', { name: 'Texte de la story' }).click()
    await expect(page.getByRole('dialog', { name: 'Texte de la story' })).toContainText(
      'Montant dû par le client (TTC).',
    )
  })

  test('voyage avec le lien de partage, en lecture seule', async ({ page, browser }) => {
    await loadCommande(page)
    await page.getByRole('button', { name: 'Texte de la story' }).click()
    await define(page, 'Client', 'Celui qui a besoin du matériel.')
    await page.keyboard.press('Escape')
    await page.getByRole('banner').getByRole('button', { name: 'Partager' }).click()
    const link = await page.getByRole('textbox', { name: 'Lien de partage' }).inputValue()

    const other = await browser.newPage({ locale: 'fr-FR' })
    await other.goto(link)
    await element(other, 'Client').getByText('Client').hover()
    await expect(other.getByRole('tooltip')).toHaveText('Celui qui a besoin du matériel.')
    await other.getByRole('button', { name: 'Texte de la story' }).click()
    const modal = other.getByRole('dialog', { name: 'Texte de la story' })
    await expect(modal).toContainText('Celui qui a besoin du matériel.')
    await expect(modal.getByRole('button', { name: /définition/ })).toHaveCount(0)
    await other.close()
  })
})

test.describe('partage par lien', () => {
  test('ouvre le lien en lecture seule, puis l’enregistre dans la bibliothèque', async ({
    page,
    browser,
  }) => {
    await loadCommande(page)
    await page.getByRole('banner').getByRole('button', { name: 'Partager' }).click()
    const link = await page.getByRole('textbox', { name: 'Lien de partage' }).inputValue()
    expect(link).toMatch(/#/)

    // Le destinataire n'a rien dans sa bibliothèque.
    const other = await browser.newPage({ locale: 'fr-FR' })
    await other.goto(link)
    await expect(
      other.getByText('Story partagée « Commande de matériel » — lecture seule'),
    ).toBeVisible()
    await expect(elements(other)).toHaveCount(4)
    await element(other, 'Client').click()
    await expect(other.getByRole('button', { name: 'Connecter' })).toHaveCount(0)

    await other.getByRole('button', { name: 'Enregistrer dans ma bibliothèque' }).click()
    await expect(other.getByText(/lecture seule/)).toHaveCount(0)
    await expect(storyTitle(other)).toHaveText('Commande de matériel')
    await element(other, 'Client').click()
    await expect(other.getByRole('button', { name: 'Connecter' })).toBeVisible()
    await other.close()
  })

  test('signale un lien abîmé', async ({ page }) => {
    await page.goto('/#story=abime')
    await expect(page.getByText('Lien de partage illisible')).toBeVisible()
  })
})

test.describe('export en image', () => {
  async function exportImage(page: Page, format: 'PNG' | 'SVG', caption = false) {
    await page.getByRole('button', { name: 'Exporter en image' }).click()
    const modal = page.getByRole('dialog', { name: 'Exporter en image' })
    await modal.getByText(format, { exact: true }).click()
    // L'interrupteur directement : cliquer son libellé fige la page sous Playwright (défilement
    // automatique dans la fenêtre Mantine), alors qu'un vrai clic souris fonctionne.
    await modal
      .getByRole('switch', { name: /Inclure les caractéristiques/ })
      .setChecked(caption, { force: true })
    const download = page.waitForEvent('download')
    await modal.getByRole('button', { name: 'Exporter', exact: true }).click()
    const file = await download
    await expect(modal).toBeHidden()
    return { name: file.suggestedFilename(), data: await readFile((await file.path())!) }
  }

  test('exporte en SVG, avec les libellés et l’encart des caractéristiques', async ({ page }) => {
    await loadCommande(page)
    const { name, data } = await exportImage(page, 'SVG', true)
    expect(name).toMatch(/\.svg$/)
    const svg = data.toString('utf8')
    expect(svg).toMatch(/^<svg|<\?xml/)
    for (const text of ['Client', 'Commande', 'passe', 'Sous 48 h', 'Le client a besoin']) {
      expect(svg).toContain(text)
    }
  })

  test('exporte en PNG', async ({ page }) => {
    await loadCommande(page)
    const { name, data } = await exportImage(page, 'PNG')
    expect(name).toMatch(/\.png$/)
    expect(data.subarray(1, 4).toString('ascii')).toBe('PNG')
    expect(data.length).toBeGreaterThan(5_000)
  })
})

test.describe('réglages', () => {
  const settings = (page: Page) => page.getByRole('button', { name: 'Réglages' })
  const html = (page: Page) => page.locator('html')

  test('choisit le thème et s’en souvient', async ({ page }) => {
    await settings(page).click()
    await page.getByRole('menuitem', { name: 'Sombre' }).click()
    await expect(html(page)).toHaveAttribute('data-mantine-color-scheme', 'dark')
    await page.reload()
    await expect(html(page)).toHaveAttribute('data-mantine-color-scheme', 'dark')

    await settings(page).click()
    await expect(page.getByRole('menuitem', { name: 'Sombre' })).toHaveAttribute(
      'aria-current',
      'true',
    )
    await page.getByRole('menuitem', { name: 'Clair' }).click()
    await expect(html(page)).toHaveAttribute('data-mantine-color-scheme', 'light')
  })

  test('suit le thème du système', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' })
    await settings(page).click()
    await page.getByRole('menuitem', { name: 'Comme le système' }).click()
    await expect(html(page)).toHaveAttribute('data-mantine-color-scheme', 'dark')
    await page.emulateMedia({ colorScheme: 'light' })
    await expect(html(page)).toHaveAttribute('data-mantine-color-scheme', 'light')
  })

  test('passe l’interface en anglais', async ({ page }) => {
    await settings(page).click()
    await page.getByRole('menuitem', { name: 'English' }).click()
    await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Palette' })).toContainText('Actors')
    await page.reload()
    await expect(page.getByRole('button', { name: 'Settings' })).toBeVisible()
  })

  test('active la grille magnétique, menu laissé ouvert', async ({ page }) => {
    await settings(page).click()
    const grid = page.getByRole('menuitem', { name: 'Grille magnétique' })
    await expect(grid).toHaveAttribute('aria-current', 'false')
    await grid.click()
    await expect(grid).toHaveAttribute('aria-current', 'true')
    await page.keyboard.press('Escape')
    await page.reload()
    await settings(page).click()
    await expect(page.getByRole('menuitem', { name: 'Grille magnétique' })).toHaveAttribute(
      'aria-current',
      'true',
    )
  })
})

test('« À propos » et « Code source » en icônes avec infobulle', async ({ page }) => {
  const source = page.getByRole('link', { name: 'Code source' })
  await expect(source).toHaveAttribute('href', 'https://github.com/TheFabioulous/dstory')
  await source.hover()
  await expect(page.getByRole('tooltip', { name: 'Code source' })).toBeVisible()

  await page.getByRole('button', { name: 'À propos' }).click()
  await expect(page.getByRole('dialog')).toContainText('GNU GPL v3.0 ou ultérieure')
})
