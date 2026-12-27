// Le site entier dans un vrai navigateur : le code compilé, les vraies migrations sur un Postgres d'essai, un faux modèle. Aucune clé, aucun coût.
// Avant : npm run build avec NEXT_PUBLIC_SUPABASE_URL=http://localhost:54399 (voir npm run test:site).
import { after, afterEach, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawn, type ChildProcess } from 'node:child_process'
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright-core'
import { fauxModele, BILAN, FIN, OBJECTION } from './faux-modele'
import { fauxSupabase, sql } from './faux-supabase'

const SITE = 'http://localhost:3199', base = `philo_site_${process.pid}`, MDP = 'motdepasse-essai'
const supa = fauxSupabase(base), modele = fauxModele()
let site: ChildProcess, navigateur: Browser, contexte: BrowserContext, page: Page, erreurs: string[] = []

before(async () => {
  execFileSync('createdb', [base])
  execFileSync('sh', ['-c', `for f in tests/base/supabase-local.sql supabase/migrations/*.sql; do PGOPTIONS='-c client_min_messages=warning' psql -qX -v ON_ERROR_STOP=1 -d ${base} -f "$f" -o /dev/null; done`])
  await sql(base, "insert into invitations (code) values ('essai');")
  supa.serveur.listen(54399); modele.listen(54398)
  site = spawn('node_modules/.bin/next', ['start', '-p', '3199'], { stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, ANTHROPIC_BASE_URL: 'http://localhost:54398', ANTHROPIC_API_KEY: 'x', SOCRATE_STATE_SECRET: 'essai', SUPABASE_SERVICE_ROLE_KEY: 'service', STRIPE_SECRET_KEY: '' } })
  for (let i = 0; i < 60 && !(await fetch(`${SITE}/legal`).catch(() => null))?.ok; i++) await new Promise(f => setTimeout(f, 250))
  navigateur = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : { channel: 'chrome' })
})
after(async () => { await navigateur?.close(); site?.kill(); supa.serveur.close(); modele.close(); supa.serveur.closeAllConnections(); modele.closeAllConnections(); execFileSync('dropdb', ['--force', base]) })

async function visiteur() {
  erreurs = []
  contexte = await navigateur.newContext({ viewport: { width: 390, height: 800 }, locale: 'fr-FR' }) // la largeur d'un téléphone
  page = await contexte.newPage(); page.setDefaultTimeout(10_000)
  page.on('pageerror', e => erreurs.push(String(e)))
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) erreurs.push(m.text()) }) // dont tout refus de la politique de sécurité (CSP)
}
afterEach(async () => { await contexte?.close() })
async function eleve(email: string) {
  const c = await supa.creer(email, MDP)
  await visiteur(); await page.goto(`${SITE}/login`)
  await page.getByLabel('Email').fill(email); await page.getByLabel('Mot de passe').fill(MDP); await page.getByRole('button', { name: 'Se connecter' }).click()
  await page.getByRole('link', { name: 'Donner ma première réponse' }).waitFor()
  return c
}
const voir = (texte: string | RegExp) => page.getByText(texte).first().waitFor()
async function dire(texte: string, reponse: string | RegExp) {
  await page.getByLabel('Ta réponse').fill(texte); await page.getByRole('button', { name: 'Envoyer' }).click(); await voir(reponse)
}

test('visiteur : présentation, puis connexion demandée ; les pages publiques s’ouvrent', async () => {
  await visiteur()
  await page.goto(SITE); await voir('Ta première réponse')
  await page.goto(`${SITE}/compte`); assert.match(page.url(), /\/login\?acces=1/)
  for (const p of ['/tarifs', '/legal', '/legal/cgv', '/coulisses']) assert.equal((await page.goto(SITE + p))!.status(), 200)
  assert.deepEqual(erreurs, [])
})

test('une séance entière : reprise après rechargement, plan, archives, un seul dilemme par jour, puis suppression du compte', async () => {
  const { id } = await eleve('eleve@exemple.fr')
  await page.getByRole('link', { name: 'Donner ma première réponse' }).click()
  await dire('Je crois que mentir détruit la confiance.', OBJECTION)
  await page.reload(); await voir(OBJECTION); await voir('Je crois que mentir détruit la confiance.')
  await dire('Alors il faut peut-être mentir.', /Kant répond que non/); await dire('Non, pas toujours.', BILAN)
  await dire('Que mentir est mal.', FIN); await voir('Pourquoi la vérité peut-elle devenir une faute ?')
  await voir('Ton plan et tes fiches sont enregistrés dans tes archives.')
  assert.equal(await page.getByLabel('Ta réponse').count(), 0)
  assert.equal(await sql(base, `select count(*) from seances_en_cours where user_id = '${id}';`), '0') // la conversation est effacée, comme promis
  await page.getByRole('button', { name: 'Terminer' }).click(); await voir('Tu as fait ton dilemme du jour')
  const r = await page.evaluate(async () => { const x = await fetch('/api/chat', { method: 'POST', body: JSON.stringify({ dilemmeId: 101 }) }); return [x.status, await x.text()] })
  assert.deepEqual(r, [429, 'deja_fait'])
  await page.goto(`${SITE}/archives?vue=philosophes`); await voir(/Kant/)
  await page.goto(`${SITE}/compte`); await voir(/2 dilemmes gratuits restants sur 3/)
  await page.getByRole('button', { name: 'Supprimer mon compte' }).click(); await page.getByLabel('Tape SUPPRIMER').fill('SUPPRIMER')
  await page.getByRole('button', { name: 'Supprimer définitivement' }).click(); await voir('Ta première réponse')
  assert.equal(await sql(base, `select (select count(*) from auth.users where id = '${id}') + (select count(*) from sessions where user_id = '${id}');`), '0')
  assert.equal(await sql(base, 'select sum(micros) > 0 from depenses_ia;'), 't')
  assert.deepEqual(erreurs, [])
})

test('détresse que seul le classifieur voit : le 3114 s’affiche, la séance s’arrête, rien n’est gardé', async () => {
  const { id } = await eleve('detresse@exemple.fr')
  await page.getByRole('link', { name: 'Donner ma première réponse' }).click()
  await dire('Ce soir je ne vois plus d’issue', /3114/)
  assert.equal(await page.getByLabel('Ta réponse').count(), 0)
  assert.equal(await sql(base, `select count(*) from seances_en_cours where user_id = '${id}';`), '0')
  await page.goto(SITE); await page.getByRole('link', { name: 'Donner ma première réponse' }).waitFor()
  assert.deepEqual(erreurs, [])
})

test('invité : séance en anglais, sans français à l’écran', async () => {
  await visiteur()
  await page.goto(`${SITE}/invitation/essai`); await page.getByRole('button', { name: 'Open the demonstration' }).click()
  await page.getByRole('link', { name: 'Give my first answer' }).click()
  await page.getByLabel('Your answer').fill('Lying destroys trust.'); await page.getByRole('button', { name: 'Send' }).click(); await voir(OBJECTION)
  assert.doesNotMatch(await page.locator('body').innerText(), /Socrate est|Écris|Ta réponse|Envoyer|À chaud/)
  await page.goto(`${SITE}/compte`); await voir(/Guest access, complete and free/)
  assert.deepEqual(erreurs, [])
})

test('mot de passe oublié : ouvrir le lien ne le consomme pas ; il sert une fois', async () => {
  const c = await supa.creer('oubli@exemple.fr', MDP); supa.jetons.set('jeton-essai', c)
  const lien = `${SITE}/auth/confirm?token_hash=jeton-essai&type=recovery`
  await fetch(lien) // le filtre d'une messagerie, avant l'élève
  await visiteur(); await page.goto(lien)
  const changer = async (mdp: string) => { await page.getByLabel('Nouveau mot de passe').fill(mdp); await page.getByLabel('Confirme le mot de passe').fill(mdp); await page.getByRole('button', { name: 'Enregistrer' }).click() }
  await changer(MDP); await voir(/C’est déjà ton mot de passe actuel/) // refusé, sans perdre le lien
  await changer('un-autre-mot-de-passe'); await page.getByRole('link', { name: 'Donner ma première réponse' }).waitFor()
  assert.equal(c.mdp, 'un-autre-mot-de-passe')
  await contexte.close(); await visiteur(); await page.goto(lien); await changer('encore-un-autre'); await voir('Ce lien a expiré ou a déjà servi.')
})

test('Supabase en panne : la page dit la panne, et ne renvoie pas l’élève connecté à la connexion', async () => {
  await eleve('panne@exemple.fr')
  try {
    supa.etat.panne = true
    await page.goto(SITE); await voir('La page n’a pas pu s’ouvrir.'); assert.equal(new URL(page.url()).pathname, '/')
    assert.equal(await page.evaluate(async () => (await fetch('/api/acces')).status), 503)
  } finally { supa.etat.panne = false }
  await page.getByRole('button', { name: 'Réessayer' }).click(); await page.goto(SITE); await page.getByRole('link', { name: 'Donner ma première réponse' }).waitFor()
})

test('commande : le prix et la date de fin sont dits avant de payer', async () => {
  await eleve('achat@exemple.fr')
  await page.goto(`${SITE}/paiement?offre=pack`); await voir(/Accès jusqu’au 15 juillet \d{4} inclus, soit \d+ jours? à partir d’aujourd’hui/)
  assert.equal(await page.getByRole('button', { name: /Valider la commande|Payer/ }).isDisabled(), true)
  assert.equal(await page.evaluate(async () => (await fetch('/api/paiement/session', { method: 'POST', body: JSON.stringify({ offre: 'pack', centimes: 1 }) })).status), 409)
  assert.deepEqual(erreurs, [])
})
