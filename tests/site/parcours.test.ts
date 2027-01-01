// Le site entier dans un vrai navigateur : le code compilé, les vraies migrations sur un Postgres d'essai, un faux modèle. Aucune clé, aucun coût.
// Avant : npm run build avec NEXT_PUBLIC_SUPABASE_URL=http://localhost:54399 (voir npm run test:site).
import { after, afterEach, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawn, type ChildProcess } from 'node:child_process'
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright-core'
import { centimesDe } from '../../lib/offres'
import { fauxModele, BILAN, FIN, OBJECTION } from './faux-modele'
import { fauxStripe } from './faux-stripe'
import { fauxSupabase, sql } from './faux-supabase'

const SITE = 'http://localhost:3199', base = `philo_site_${process.pid}`, MDP = 'motdepasse-essai'
const supa = fauxSupabase(base), modele = fauxModele(), stripe = fauxStripe(`${SITE}/api/paiement/webhook`)
let site: ChildProcess, navigateur: Browser, contexte: BrowserContext, page: Page, erreurs: string[] = []

before(async () => {
  execFileSync('createdb', [base])
  execFileSync('sh', ['-c', `for f in tests/base/supabase-local.sql supabase/migrations/*.sql; do PGOPTIONS='-c client_min_messages=warning' psql -qX -v ON_ERROR_STOP=1 -d ${base} -f "$f" -o /dev/null; done`])
  await sql(base, "insert into invitations (code) values ('essai');")
  supa.serveur.listen(54399); modele.listen(54398); stripe.serveur.listen(54397)
  site = spawn('node_modules/.bin/next', ['start', '-p', '3199'], { stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, ANTHROPIC_BASE_URL: 'http://localhost:54398', ANTHROPIC_API_KEY: 'x', SOCRATE_STATE_SECRET: 'essai', SUPABASE_SERVICE_ROLE_KEY: 'service', STRIPE_SECRET_KEY: 'sk_test_essai', STRIPE_WEBHOOK_SECRET: stripe.secret, NODE_OPTIONS: '--require ./tests/site/vers-faux-stripe.cjs' } })
  for (let i = 0; i < 60 && !(await fetch(`${SITE}/legal`).catch(() => null))?.ok; i++) await new Promise(f => setTimeout(f, 250))
  navigateur = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : { channel: 'chrome' })
})
after(async () => { await navigateur?.close(); site?.kill(); for (const s of [supa.serveur, modele, stripe.serveur]) { s.close(); s.closeAllConnections() } execFileSync('dropdb', ['--force', base]) })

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
/** Typographie française : aucun « ? », « : » ou guillemet précédé d'une espace ordinaire, qui pourrait passer seul à la ligne. */
async function insecable() {
  const texte = await page.locator('body').innerText()
  assert.deepEqual(texte.match(/.{0,30}(?: [?!:;»]|« ).{0,10}/g) ?? [], [], page.url())
}
async function dire(texte: string, reponse: string | RegExp) {
  await page.getByLabel('Ta réponse').fill(texte); await page.getByRole('button', { name: 'Envoyer' }).click(); await voir(reponse)
}

test('visiteur : présentation, puis connexion demandée ; les pages publiques s’ouvrent', async () => {
  await visiteur()
  await page.goto(SITE); await voir('Ta première réponse'); await insecable()
  await page.goto(`${SITE}/compte`); assert.match(page.url(), /\/login\?acces=1/)
  for (const p of ['/tarifs', '/legal', '/legal/cgv']) { assert.equal((await page.goto(SITE + p))!.status(), 200); await insecable() }
  for (const p of ['/coulisses', '/behind-the-scenes']) { await page.goto(SITE + p); assert.equal(page.url(), `${SITE}/`) } // page retirée : l'ancien lien mène à l'accueil
  assert.deepEqual(await (await fetch(`${SITE}/api/sante`)).json(), { alertes: 0 })
  assert.deepEqual(erreurs, [])
})

test('moteurs de recherche : robots.txt et le plan du site se lisent sans connexion, et chaque page du plan a son titre et sa description', async () => {
  const robots = await fetch(`${SITE}/robots.txt`, { redirect: 'manual' }); assert.equal(robots.status, 200)
  assert.match(await robots.text(), /Sitemap: https:\/\/philodilemme\.com\/sitemap\.xml/)
  const plan = await fetch(`${SITE}/sitemap.xml`, { redirect: 'manual' }); assert.equal(plan.status, 200)
  const adresses = [...(await plan.text()).matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]), vus = new Set<string>()
  assert.ok(adresses.length >= 4)
  await visiteur()
  for (const a of adresses) {
    assert.equal((await page.goto(a.replace('https://philodilemme.com', SITE)))!.status(), 200)
    assert.equal(new URL((await page.locator('link[rel=canonical]').getAttribute('href'))!).href, a) // la page se désigne elle-même
    vus.add(await page.title()); vus.add((await page.locator('meta[name=description]').getAttribute('content'))!)
  }
  assert.equal(vus.size, 2 * adresses.length) // aucun titre ni description en double
  for (const i of ['/favicon.ico', '/icon.png', '/apple-icon.png']) assert.match((await fetch(SITE + i, { redirect: 'manual' })).headers.get('content-type') ?? '', /^image\//) // l'icône que Google affiche
  await page.goto(SITE); assert.equal(JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!).name, 'PhiloDilemme')
  assert.deepEqual(erreurs, [])
})

test('une séance entière : reprise après rechargement, plan, archives, un seul dilemme par jour, puis suppression du compte', async () => {
  const { id } = await eleve('eleve@exemple.fr')
  await page.getByRole('link', { name: 'Donner ma première réponse' }).click()
  await dire('Je crois que mentir détruit la confiance.', OBJECTION)
  await page.goto(`${SITE}/archives`); await voir('Ton premier plan apparaîtra ici'); await page.getByRole('link', { name: 'Reprendre mon dilemme' }).click()
  await voir(OBJECTION); await page.reload(); await voir(OBJECTION); await voir('Je crois que mentir détruit la confiance.')
  await dire('Alors il faut peut-être mentir.', /Kant répond que non/); await dire('Non, pas toujours.', BILAN)
  await dire('Que mentir est mal.', FIN); await voir('Pourquoi la vérité peut-elle devenir une faute ?')
  await voir('Ton plan et tes fiches sont enregistrés dans tes archives.'); await insecable()
  assert.equal(await page.getByLabel('Ta réponse').count(), 0)
  assert.equal(await sql(base, `select count(*) from seances_en_cours where user_id = '${id}';`), '0') // la conversation est effacée, comme promis
  await page.getByRole('button', { name: 'Terminer' }).click(); await voir('Tu as fait ton dilemme du jour')
  const fait = Number(await sql(base, `select dilemme_id from seances_jour where user_id = '${id}';`)), autre = fait === 101 ? 102 : 101
  await page.goto(`${SITE}/chat?id=${fait}`); await voir('Tu as déjà fait ce dilemme.')
  await page.goto(`${SITE}/chat?id=${autre}`); await voir("Tu as déjà fait ton dilemme d'aujourd'hui.")
  await page.goto(`${SITE}/archives`); await page.locator('summary').click(); await voir(/Problématique/); await insecable()
  await page.setViewportSize({ width: 375, height: 800 }); await page.goto(`${SITE}/archives?vue=philosophes`); await voir(/Kant/); await insecable()
  const onglet = (await page.getByRole('link', { name: 'Mes philosophes' }).boundingBox())!
  assert.ok(onglet.x + onglet.width <= 375 - 24, `l'onglet touche le bord : ${onglet.x + onglet.width}`) // la marge de la page
  await page.goto(`${SITE}/compte`); await voir(/2 dilemmes gratuits restants sur 3/); await insecable()
  await page.getByRole('button', { name: 'Supprimer mon compte' }).click(); await page.getByLabel('Tape SUPPRIMER').fill('SUPPRIMER')
  await page.getByRole('button', { name: 'Supprimer définitivement' }).click(); await voir('Ta première réponse')
  assert.equal(await sql(base, `select (select count(*) from auth.users where id = '${id}') + (select count(*) from sessions where user_id = '${id}');`), '0')
  assert.equal(await sql(base, 'select sum(micros) > 0 from depenses_ia;'), 't')
  assert.deepEqual(erreurs, [])
})

test('détresse que seul le classifieur voit : le 3114 s’affiche, la séance s’arrête, rien n’est gardé', async () => {
  const { id } = await eleve('detresse@exemple.fr')
  await page.getByRole('link', { name: 'Donner ma première réponse' }).click()
  await dire('Ce soir je ne vois plus d’issue', 'En cas de danger immédiat')
  assert.equal(await page.getByLabel('Ta réponse').count(), 0)
  assert.equal(await sql(base, `select count(*) from seances_en_cours where user_id = '${id}';`), '0')
  await page.goto(SITE); await page.getByRole('link', { name: 'Donner ma première réponse' }).waitFor()
  assert.deepEqual(erreurs, [])
})

test('réseau coupé pendant un message de danger : les numéros s’affichent quand même, et s’appellent d’un geste ; un message ordinaire n’est pas perdu', async () => {
  await eleve('reseau@exemple.fr')
  await page.getByRole('link', { name: 'Donner ma première réponse' }).click(); await voir('Si tu ne vas pas bien')
  await page.route('**/api/chat', r => r.abort())
  await dire('Mentir est mal.', 'Une erreur est survenue. Réessaie.'); assert.equal(await page.getByLabel('Ta réponse').inputValue(), 'Mentir est mal.')
  await page.unroute('**/api/chat'); await page.route('**/api/chat', r => r.fulfill({ status: 401, body: 'Non connecté' }))
  await page.getByLabel('Ta réponse').fill('Je veux mourir'); await page.getByRole('button', { name: 'Envoyer' }).click(); await voir('En cas de danger immédiat')
  assert.deepEqual(await page.getByRole('log').getByRole('link').evaluateAll(l => l.map(a => a.getAttribute('href'))), ['tel:3114', 'tel:15', 'tel:112'])
  assert.equal(await page.getByLabel('Ta réponse').count(), 0); assert.deepEqual(erreurs, [])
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

test('arrêt d’urgence : un nouveau compte gratuit lit la pause, une séance commencée continue, un abonné ouvre la sienne', async () => {
  await eleve('commencee@exemple.fr')
  await page.getByRole('link', { name: 'Donner ma première réponse' }).click(); await dire('Je crois que mentir détruit la confiance.', OBJECTION)
  await sql(base, 'update depenses_ia set micros = micros + 50000000, micros_gratuit = micros_gratuit + 50000000 where jour = jour_paris();')
  try {
    await page.reload(); await voir(OBJECTION); await dire('Alors il faut peut-être mentir.', /Kant répond que non/); await contexte.close()
    const { id } = await eleve('nouveau@exemple.fr')
    await page.getByRole('link', { name: 'Donner ma première réponse' }).click(); await voir('Les nouveaux dilemmes gratuits sont en pause'); await insecable()
    await sql(base, `insert into subscriptions (user_id, status, plan, current_period_end) values ('${id}', 'active', 'mensuel', now() + interval '1 month') on conflict (user_id) do update set status = 'active', plan = 'mensuel', current_period_end = excluded.current_period_end;`)
    await page.reload(); await dire('Je crois que mentir détruit la confiance.', OBJECTION)
    assert.deepEqual(erreurs, [])
  } finally { await sql(base, 'update depenses_ia set micros = micros - 50000000, micros_gratuit = micros_gratuit - 50000000 where jour = jour_paris();') }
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

async function payer(offre: 'mensuel' | 'pack') {
  await page.goto(`${SITE}/paiement?offre=${offre}`)
  for (const c of await page.getByRole('checkbox').all()) await c.check()
  await page.getByRole('button', { name: 'Payer avec la carte de test' }).click()
  await page.getByRole('button', { name: 'Payer', exact: true }).click(); await page.waitForURL(/\/compte\?commande=ok/)
}
const commander = () => page.evaluate(async c => { const r = await fetch('/api/paiement/session', { method: 'POST', body: JSON.stringify({ offre: 'pack', centimes: c }) }); return `${r.status} ${r.ok ? '' : await r.text()}` }, centimesDe('pack'))
const ligne = (id: string) => sql(base, `select plan || ' ' || status from subscriptions where user_id = '${id}';`)

test('achat du pack : payé, annoncé en attente, pas payable deux fois, actif dès l’avis de Stripe, puis remboursé', async () => {
  const { id } = await eleve('pack@exemple.fr')
  await payer('pack'); await voir('Paiement reçu.')
  assert.equal(stripe.commandes.at(-1)!.montant, centimesDe('pack')); assert.equal(await commander(), '409 en_attente')
  await stripe.avertirCommande(); await voir('Ta formule est active.') // sans recharger la page
  await voir(/Accès jusqu’au 15 juillet/); assert.equal(await ligne(id), 'pack active'); assert.equal(await commander(), '409 Tu as déjà une formule en cours.')
  await page.goto(`${SITE}/paiement?offre=pack`); await voir('Tu as déjà une formule en cours'); assert.equal(await page.getByRole('checkbox').count(), 0)
  await page.getByRole('link', { name: 'Voir ma formule' }).click(); await page.waitForURL(/\/compte$/); await page.goto(`${SITE}/compte?commande=ok`)
  await stripe.rembourser(); await page.reload(); await voir('Ta formule a été remboursée')
  assert.equal(await page.getByText(/Paiement reçu|Ta formule est active/).count(), 0); assert.equal(await commander(), '200 ')
  assert.deepEqual(erreurs, [])
})

test('mensuel : prélèvement échoué, nouvelle commande, l’ancien abonnement est arrêté, puis résiliation et passage au pack', async () => {
  const { id } = await eleve('mensuel@exemple.fr')
  await payer('mensuel'); await stripe.avertirCommande(); await voir('Prochain renouvellement le')
  const premier = stripe.commandes.at(-1)!.abonnement!
  await stripe.changer(premier, 'past_due'); await page.goto(`${SITE}/compte`); await voir('Le dernier prélèvement de ton abonnement mensuel a échoué')
  await payer('mensuel'); await voir('Paiement reçu.'); assert.equal(await page.getByText('a échoué').count(), 0) // « prélèvement échoué, commander à nouveau » inviterait à payer encore
  await stripe.avertirCommande(); await voir('Ta formule est active.'); assert.equal(stripe.abonnements.get(premier)!.status, 'canceled')
  await page.getByRole('button', { name: 'Résilier mon abonnement' }).click(); await page.getByRole('button', { name: 'Oui, résilier' }).click(); await voir('Abonnement résilié.')
  await payer('pack'); await voir('Paiement reçu.'); await stripe.avertirCommande(); await voir('Ta formule est active.')
  assert.equal(await ligne(id), 'pack active'); assert.ok([...stripe.abonnements.values()].every(a => a.status === 'canceled'))
  assert.equal(await sql(base, 'select count(*) from alertes;'), '0'); assert.deepEqual(erreurs, [])
})
