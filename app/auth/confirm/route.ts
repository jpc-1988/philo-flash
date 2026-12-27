import { NextResponse } from 'next/server'
import type { EmailOtpType } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'

// Lien de confirmation d'email, version « token_hash » : fonctionne même si le mail est ouvert
// dans un autre navigateur ou une autre fenêtre que celle de l'inscription (ce que le lien
// « code » de /auth/callback ne permet pas, faute du cookie de vérification).
// Modèle de mail Supabase attendu : {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email
// Modèle « Reset password » : {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const token_hash = searchParams.get('token_hash')
  const type = searchParams.get('type') as EmailOtpType | null
  // Mot de passe oublié : le jeton ne sert qu'une fois, et le filtre de certaines messageries ouvre les liens avant
  // l'élève. On ne le consomme donc pas ici, mais quand il enregistre son nouveau mot de passe.
  if (token_hash && type === 'recovery') return NextResponse.redirect(`${origin}/mot-de-passe?jeton=${encodeURIComponent(token_hash)}`)
  if (token_hash && type) {
    const supabase = await createClient()
    const { error } = await supabase.auth.verifyOtp({ type, token_hash })
    if (!error) return NextResponse.redirect(`${origin}/`)
  }
  return NextResponse.redirect(`${origin}/login?lien=${type === 'recovery' ? 'mdp' : 'expire'}`)
}
