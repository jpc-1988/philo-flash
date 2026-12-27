// Pages publiques et privées : le vrai middleware, avec une fausse session.
import { before, mock, test } from 'node:test'
import assert from 'node:assert/strict'
import { NextRequest } from 'next/server'

let user: object | null = null
type Options = { cookies: { setAll: (l: { name: string; value: string; options: object }[]) => void } }
mock.module('@supabase/ssr', { namedExports: { createServerClient: (_u: string, _k: string, o: Options) => ({ auth: { getUser: async () => { o.cookies.setAll([{ name: 'session', value: 'neuve', options: {} }]); return { data: { user } } } } }) } })
let middleware: (r: NextRequest) => Promise<Response>
before(async () => { middleware = (await import('../middleware')).middleware })
const aller = (chemin: string) => middleware(new NextRequest(`http://x${chemin}`))

test('sans connexion : pages privées vers /login, API en 401, pages publiques ouvertes', async () => {
  user = null
  for (const p of ['/chat', '/archives', '/compte', '/paiement', '/loginx']) assert.match((await aller(p)).headers.get('location') ?? '', /\/login\?/, p)
  for (const p of ['/api/chat', '/api/plan', '/api/export', '/api/paiement/session', '/api/paiement/resilier']) assert.equal((await aller(p)).status, 401, p)
  for (const p of ['/login', '/legal', '/legal/cgv', '/tarifs', '/bienvenue', '/invitation/x', '/auth/confirm', '/api/paiement/webhook']) { const r = await aller(p); assert.equal(r.status, 200, p); assert.equal(r.headers.get('location'), null, p) }
  assert.match((await aller('/')).headers.get('x-middleware-rewrite') ?? '', /\/bienvenue$/)
})
test('connecté : /login ramène à l’accueil, avec la session renouvelée', async () => {
  user = { id: 'u' }
  const r = await aller('/login')
  assert.equal(r.headers.get('location'), 'http://x/'); assert.match(r.headers.get('set-cookie') ?? '', /session=neuve/)
  assert.equal((await aller('/archives')).status, 200)
})
