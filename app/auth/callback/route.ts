import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// Retour des liens Supabase au format « code » : confirmation d'email, ou nouveau mot de passe (?suite=mot-de-passe).
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  if (code) {
    const supabase = await createClient()
    await supabase.auth.exchangeCodeForSession(code)
  }
  return NextResponse.redirect(searchParams.get('suite') === 'mot-de-passe' ? `${origin}/mot-de-passe` : `${origin}/`)
}
