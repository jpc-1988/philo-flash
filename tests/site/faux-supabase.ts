// Un Supabase d'essai : les vraies migrations sur un vrai Postgres, derrière le minimum de l'API de Supabase dont le site se sert
// (connexion et tables). Les règles d'accès (RLS, fonctions SQL) sont donc les vraies ; la connexion, elle, est imitée.
import { spawn } from 'node:child_process'
import { createServer, type IncomingMessage } from 'node:http'
import { randomUUID } from 'node:crypto'

const nom = (s: string) => { if (!/^[a-z_]+$/.test(s)) throw new Error(`nom refusé : ${s}`); return s }
const lit = (v: unknown) => v === null || v === undefined ? 'null' : `'${(typeof v === 'object' ? JSON.stringify(v) : String(v)).replace(/'/g, "''")}'`

export function sql(base: string, texte: string): Promise<string> {
  return new Promise((ok, ko) => {
    const p = spawn('psql', ['-qAtX', '-v', 'ON_ERROR_STOP=1', '-d', base]); let out = '', err = ''
    p.stdout.on('data', d => { out += d }); p.stderr.on('data', d => { err += d })
    p.on('close', c => (c ? ko(new Error(err.trim())) : ok(out.trim())))
    p.stdin.end(texte)
  })
}

type Compte = { id: string; email: string | null; mdp: string; is_anonymous: boolean }
export function fauxSupabase(base: string) {
  const comptes: Compte[] = [], jetons = new Map<string, Compte>() // jetons de réinitialisation, à usage unique
  const etat = { panne: false }
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const fiche = (c: Compte) => ({ id: c.id, aud: 'authenticated', role: 'authenticated', email: c.email ?? '', is_anonymous: c.is_anonymous, app_metadata: {}, user_metadata: {}, identities: [{}], created_at: '2026-01-01T00:00:00Z' })
  const session = (c: Compte) => {
    const exp = Math.floor(Date.now() / 1000) + 3600
    return { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: c.id, role: 'authenticated', is_anonymous: c.is_anonymous, exp, session_id: 's' })}.c2ln`, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: c.id, user: fiche(c) }
  }
  const porteur = (r: IncomingMessage) => (r.headers.authorization ?? '').replace(/^Bearer /, '')
  const lire = (jeton: string) => { try { return JSON.parse(Buffer.from(jeton.split('.')[1], 'base64url').toString()) as { sub: string } } catch { return null } }

  async function creer(email: string | null, mdp = '') {
    const c = { id: randomUUID(), email, mdp, is_anonymous: !email }
    comptes.push(c); await sql(base, `insert into auth.users (id, email, is_anonymous) values ('${c.id}', ${lit(email)}, ${!email});`)
    return c
  }
  const existe = async (id: string) => (await sql(base, `select count(*) from auth.users where id = ${lit(id)};`)) === '1'

  async function auth(chemin: string, r: IncomingMessage, corps: any): Promise<[number, unknown]> {
    if (chemin === '/token') { // connexion, ou renouvellement
      const c = comptes.find(x => corps.refresh_token ? x.id === corps.refresh_token : x.email === corps.email && x.mdp === corps.password)
      return c && await existe(c.id) ? [200, session(c)] : [400, { error_code: 'invalid_credentials', msg: 'Invalid login credentials' }]
    }
    if (chemin === '/signup') return [200, session(await creer(corps.email ?? null, corps.password))]
    if (chemin === '/verify') { const c = jetons.get(corps.token_hash); jetons.delete(corps.token_hash); return c ? [200, session(c)] : [403, { error_code: 'otp_expired', msg: 'expired' }] }
    if (chemin.startsWith('/admin/users/')) { const c = comptes.find(x => x.id === chemin.slice(13)); return porteur(r) === 'service' && c && await existe(c.id) ? [200, fiche(c)] : [404, { error_code: 'user_not_found', msg: 'User not found' }] }
    if (chemin === '/logout') return [204, null]
    const c = comptes.find(x => x.id === lire(porteur(r))?.sub)
    if (chemin !== '/user' || !c || !(await existe(c.id))) return [403, { error_code: 'user_not_found', msg: 'User not found' }]
    if (r.method === 'PUT') { if (corps.password === c.mdp) return [422, { error_code: 'same_password', msg: 'same' }]; c.mdp = corps.password }
    return [200, fiche(c)]
  }

  async function rest(chemin: string, q: URLSearchParams, r: IncomingMessage, corps: any) {
    const jeton = porteur(r), revendique = lire(jeton)
    const role = jeton === 'service' ? 'service_role' : revendique ? 'authenticated' : 'anon'
    const executer = async (requete: string) => JSON.parse(await sql(base, `begin; select set_config('request.jwt.claims', ${lit(revendique ?? {})}, true) \\g /dev/null
set local role ${role}; ${requete}; commit;`) || 'null')
    if (chemin.startsWith('/rpc/')) return executer(`select to_jsonb(${nom(chemin.slice(5))}(${Object.entries(corps ?? {}).map(([k, v]) => `${nom(k)} => ${lit(v)}`).join(', ')}))`)
    const table = nom(chemin.slice(1))
    const ou = [...q].filter(([k]) => !['select', 'order', 'limit', 'on_conflict', 'columns'].includes(k)).map(([k, v]) => {
      const sauf = /^not\.in\.\(([a-z_,]+)\)$/.exec(v); if (sauf) return `${nom(k)} not in (${sauf[1].split(',').map(lit).join(', ')})`
      const eq = /^eq\.(.*)$/s.exec(v); if (!eq) throw new Error(`filtre non prévu : ${k}=${v}`)
      return `${nom(k)} = ${lit(eq[1])}`
    })
    const filtre = ou.length ? ` where ${ou.join(' and ')}` : ''
    if (r.method === 'GET' || r.method === 'HEAD') {
      const colonnes = (q.get('select') ?? '*') === '*' ? '*' : q.get('select')!.split(',').map(nom).join(', ')
      const tri = q.get('order') ? ` order by ${q.get('order')!.split(',').map(o => { const [c, sens] = o.split('.'); return `${nom(c)} ${sens === 'desc' ? 'desc' : 'asc'}` }).join(', ')}` : ''
      return executer(`select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select ${colonnes} from ${table}${filtre}${tri}) x`)
    }
    const champs = Object.keys(corps ?? {}).map(nom)
    if (r.method === 'PATCH') return executer(`update ${table} set ${champs.map(c => `${c} = ${lit(corps[c])}`).join(', ')}${filtre}`)
    if (r.method === 'DELETE') return executer(`delete from ${table}${filtre}`)
    return executer(`insert into ${table} (${champs.join(', ')}) values (${champs.map(c => lit(corps[c])).join(', ')}) on conflict (user_id) do update set ${champs.map(c => `${c} = excluded.${c}`).join(', ')}`)
  }

  const serveur = createServer(async (r, s) => {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' }
    if (r.method === 'OPTIONS') return s.writeHead(204, cors).end()
    let texte = ''; for await (const m of r) texte += m
    const url = new URL(r.url!, 'http://x'), corps = texte ? JSON.parse(texte) : null
    try {
      if (etat.panne) return s.writeHead(503, cors).end('{}')
      if (url.pathname.startsWith('/auth/v1')) { const [code, rep] = await auth(url.pathname.slice(8), r, corps); return s.writeHead(code, { ...cors, 'content-type': 'application/json' }).end(rep ? JSON.stringify(rep) : undefined) }
      const rep = await rest(url.pathname.slice(8), url.searchParams, r, corps)
      s.writeHead(200, { ...cors, 'content-type': 'application/json', ...(Array.isArray(rep) ? { 'content-range': `0-${rep.length}/${rep.length}` } : {}) }).end(r.method === 'HEAD' ? undefined : JSON.stringify(rep))
    } catch (e) {
      console.error('faux Supabase', r.method, r.url, (e as Error).message)
      s.writeHead(400, { ...cors, 'content-type': 'application/json' }).end(JSON.stringify({ code: 'P0001', message: (e as Error).message }))
    }
  })
  return { serveur, etat, creer, jetons }
}
