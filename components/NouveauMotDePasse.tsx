'use client'
import Link from 'next/link'
import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { enPanne } from '@/lib/supabase/panne'
import { useT } from '@/components/Langue'

export function NouveauMotDePasse({ jeton }: { jeton?: string }) {
  const router = useRouter()
  const t = useT()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [expire, setExpire] = useState(false)
  const ouvert = useRef(!jeton) // le jeton ne sert qu'une fois : après un mot de passe refusé, on ne le renvoie pas

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (password.length < 8) return setError(t('Le mot de passe doit contenir au moins 8 caractères.', 'The password must be at least 8 characters long.'))
    if (password !== confirm) return setError(t('Les mots de passe ne correspondent pas.', 'The passwords do not match.'))
    setBusy(true)
    const supabase = createClient()
    if (!ouvert.current) {
      const { error } = await supabase.auth.verifyOtp({ type: 'recovery', token_hash: jeton! })
      if (error) {
        setBusy(false)
        if (enPanne(error)) return setError(t('Le service ne répond pas. Réessaie dans un instant.', 'The service is not responding. Try again in a moment.'))
        return setExpire(true)
      }
      ouvert.current = true
    }
    const { error } = await supabase.auth.updateUser({ password })
    if (error) {
      setBusy(false)
      return setError(error.code === 'same_password'
        ? t('C’est déjà ton mot de passe actuel. Choisis-en un autre, ou retourne à l’accueil.', 'This is already your password. Choose another one, or go back to the home page.')
        : t('Le mot de passe n’a pas pu être changé. Demande un nouveau lien et réessaie.', 'The password could not be changed. Ask for a new link and try again.'))
    }
    router.push('/'); router.refresh()
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 px-6">
      <h1 className="titre text-[2.3rem]">{t('Nouveau mot de passe', 'New password')}</h1>
      <form onSubmit={submit} className="marge flex w-full flex-col items-start gap-4">
        <input className="champ" type="password" autoComplete="new-password" placeholder={t('Nouveau mot de passe', 'New password')} aria-label={t('Nouveau mot de passe', 'New password')} value={password} onChange={e => setPassword(e.target.value)} required />
        <input className="champ" type="password" autoComplete="new-password" placeholder={t('Confirme le mot de passe', 'Confirm the password')} aria-label={t('Confirme le mot de passe', 'Confirm the password')} value={confirm} onChange={e => setConfirm(e.target.value)} required />
        {expire && <p className="text-sm" role="alert" style={{ color: 'var(--vert)' }}>{t('Ce lien a expiré ou a déjà servi.', 'This link has expired or was already used.')} <Link href="/login?lien=mdp" className="underline">{t('En demander un autre', 'Ask for another one')}</Link></p>}
        {error && <p className="text-sm" role="alert" style={{ color: 'var(--vert)' }}>{error}</p>}
        <button disabled={busy} className="bouton" style={{ opacity: busy ? .6 : 1 }}>{t('Enregistrer', 'Save')}</button>
      </form>
    </main>
  )
}
