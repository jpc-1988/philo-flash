import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { enPanne } from '@/lib/supabase/panne'

// Pages publiques : connexion, pages légales, tarifs. Tout le reste exige une connexion.
// Un visiteur non connecté qui arrive sur / voit la page de présentation (/bienvenue).
const PUBLIC = ['/login', '/auth', '/legal', '/tarifs', '/bienvenue', '/invitation', '/api/paiement/webhook', '/api/sante', '/api/essai-alerte']
export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request })
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
        },
      },
    }
  )
  const { data: { user }, error } = await supabase.auth.getUser()
  const { pathname } = request.nextUrl
  // Une redirection est une autre réponse : elle doit emporter les cookies de session renouvelés ci-dessus, sinon ils sont perdus.
  const avecCookies = (r: NextResponse) => { response.cookies.getAll().forEach(c => r.cookies.set(c)); return r }
  // Le lien « mot de passe oublié » s'ouvre sans connexion : son jeton la donnera (components/NouveauMotDePasse.tsx).
  const isPublic = PUBLIC.some(p => pathname === p || pathname.startsWith(p + '/')) || (pathname === '/mot-de-passe' && request.nextUrl.searchParams.has('jeton'))
  // Supabase en panne : on ne sait pas si le visiteur est connecté. La page s'ouvre et dit la panne (app/error.tsx, ou 503 des routes) au lieu
  // de le renvoyer à la connexion ; elle ne montre rien pour autant, puisque les données sont protégées par la base.
  if (!user && enPanne(error)) return response
  if (!user && pathname === '/') {
    const url = request.nextUrl.clone(); url.pathname = '/bienvenue'
    return avecCookies(NextResponse.rewrite(url))
  }
  if (!user && pathname.startsWith('/api/') && !isPublic) return new NextResponse('Non connecté', { status: 401 })
  if (!user && !isPublic) {
    const url = request.nextUrl.clone(); url.pathname = '/login'
    // « Choisir » une formule sans compte : on ouvre l'inscription. Ailleurs, on dit pourquoi la connexion est demandée.
    url.searchParams.set(pathname === '/paiement' ? 'inscription' : 'acces', '1')
    return avecCookies(NextResponse.redirect(url))
  }
  if (user && pathname.startsWith('/login')) {
    const url = request.nextUrl.clone(); url.pathname = '/'
    return avecCookies(NextResponse.redirect(url))
  }
  return response
}

// robots.txt et sitemap.xml passent sans connexion : les moteurs de recherche les lisent.
export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico|robots.txt$|sitemap.xml$|.*\\.(?:svg|png|jpg|ico)$).*)'] }
