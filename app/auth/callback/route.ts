import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// Retour des liens Supabase au format « code » : confirmation d'email, ou nouveau mot de passe (?suite=mot-de-passe).
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const mdp = searchParams.get('suite') === 'mot-de-passe'
  const { error } = code ? await (await createClient()).auth.exchangeCodeForSession(code) : { error: true }
  if (error) return NextResponse.redirect(`${origin}/login?lien=${mdp ? 'mdp' : 'expire'}`)
  return NextResponse.redirect(mdp ? `${origin}/mot-de-passe` : `${origin}/`)
}
