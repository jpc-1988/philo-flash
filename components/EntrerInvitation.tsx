'use client'
import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { COOKIE_LANGUE } from '@/lib/langue'

const MESSAGES: Record<string, string> = {
  invalide: 'This invitation link is not valid, or no longer active.',
  complet: 'Too many demonstration accounts were opened today. Please come back tomorrow.',
  compte: 'You are signed in with a regular account. Sign out, or open this link in a private window, to try the demonstration.',
  erreur: 'The demonstration could not be opened. Please try again.',
}

/** Crée un compte anonyme (si le visiteur n'est pas connecté), y attache l'invitation, puis ouvre le site. */
export function EntrerInvitation({ code }: { code: string }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [echec, setEchec] = useState('')

  async function entrer() {
    setBusy(true); setEchec('')
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user && (await supabase.auth.signInAnonymously()).error) { setEchec('erreur'); setBusy(false); return }
    const { data, error } = await supabase.rpc('activer_invitation', { p_code: code })
    if (error || data !== 'ok') {
      // Un compte anonyme sans invitation valable ne sert à rien : on le ferme.
      if (!user) await supabase.auth.signOut()
      setEchec(error ? 'erreur' : String(data)); setBusy(false); return
    }
    // Un invité arrive par un lien en anglais : l'interface passe en anglais (il peut revenir au français d'un clic).
    document.cookie = `${COOKIE_LANGUE}=en; path=/; max-age=31536000; samesite=lax`
    router.push('/'); router.refresh()
  }

  return (
    <div className="flex flex-col gap-3">
      <button onClick={entrer} disabled={busy} className="bouton self-start" style={{ opacity: busy ? .5 : 1 }}>Open the demonstration</button>
      {echec && <p role="alert" className="text-sm" style={{ color: 'var(--vert)' }}>{MESSAGES[echec] ?? MESSAGES.erreur}</p>}
      <Link href="/behind-the-scenes" className="lien note self-start">How it is built</Link>
    </div>
  )
}
