'use client'
import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useT } from '@/components/Langue'

type Mode = 'login' | 'signup' | 'oubli'
/** Raison pour laquelle le visiteur arrive ici, donnée dans l'adresse (voir app/login/page.tsx). */
export type Motif = 'expire' | 'mdp' | 'acces' | null

export function Connexion({ inscription = false, motif = null }: { inscription?: boolean; motif?: Motif }) {
  const router = useRouter()
  const t = useT()
  const [mode, setMode] = useState<Mode>(inscription ? 'signup' : 'login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [age, setAge] = useState(false)
  // Liens reçus par email refusés (expirés ou déjà utilisés) : /auth/confirm renvoie ici.
  const [error, setError] = useState(
    motif === 'expire' ? t('Ce lien de confirmation a expiré ou a déjà servi. Si ton compte est confirmé, connecte-toi ; sinon inscris-toi de nouveau.', 'This confirmation link has expired or was already used. If your account is confirmed, log in; otherwise sign up again.')
    : motif === 'mdp' ? t('Ce lien a expiré ou a déjà servi. Clique sur « Mot de passe oublié ? » pour en recevoir un autre.', 'This link has expired or was already used. Click “Forgotten password?” to receive another one.')
    : '')
  const [info, setInfo] = useState(motif === 'acces' ? t('Connecte-toi ou crée un compte pour ouvrir cette page.', 'Sign in or create an account to open this page.') : '')
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(''); setInfo('')
    if (mode === 'signup') {
      if (password.length < 8) return setError(t('Le mot de passe doit contenir au moins 8 caractères.', 'The password must be at least 8 characters long.'))
      if (password !== confirm) return setError(t('Les mots de passe ne correspondent pas.', 'The passwords do not match.'))
      if (!age) return setError(t('Tu dois confirmer avoir plus de 15 ans.', 'You must confirm that you are over 15.'))
    }
    setBusy(true)
    const supabase = createClient()
    if (mode === 'oubli') {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/auth/callback?suite=mot-de-passe` })
      if (error) setError(error.status === 429 ? t('Trop de demandes. Attends quelques minutes, puis réessaie.', 'Too many requests. Wait a few minutes, then try again.') : t('L’email n’a pas pu être envoyé. Réessaie.', 'The email could not be sent. Try again.'))
      // Même réponse que l'adresse soit inscrite ou non : on ne révèle pas qui a un compte.
      else setInfo(t('Si un compte existe avec cette adresse, un email vient de partir : clique sur le lien qu’il contient pour choisir un nouveau mot de passe. Regarde aussi dans les indésirables.', 'If an account exists with this address, an email is on its way: click the link in it to choose a new password. Check your spam folder too.'))
      setBusy(false); return
    }
    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error?.code === 'email_not_confirmed') setError(t('Ton adresse n’est pas encore confirmée : clique sur le lien reçu par email.', 'Your address is not confirmed yet: click the link sent to you by email.'))
      else if (error) setError(t('Email ou mot de passe incorrect.', 'Wrong email or password.'))
      else { router.push('/'); router.refresh() }
    } else {
      const { data, error } = await supabase.auth.signUp({
        email, password,
        options: { emailRedirectTo: `${location.origin}/auth/callback` },
      })
      // Les messages de Supabase sont en anglais : on traduit les cas courants.
      if (error) setError(
        error.status === 429 ? t('Trop de demandes. Attends quelques minutes, puis réessaie.', 'Too many requests. Wait a few minutes, then try again.')
        : error.code === 'user_already_exists' || error.code === 'email_exists' ? t('Un compte existe déjà avec cette adresse. Connecte-toi.', 'An account already exists with this address. Log in.')
        : error.code === 'weak_password' ? t('Ce mot de passe est trop facile à deviner. Choisis-en un autre.', 'This password is too easy to guess. Choose another one.')
        : error.code === 'email_address_invalid' || error.code === 'validation_failed' ? t('Cette adresse email n’est pas valide.', 'This email address is not valid.')
        : t('Le compte n’a pas pu être créé. Réessaie.', 'The account could not be created. Try again.'))
      // Si la confirmation par email est coupée dans Supabase (elle est active depuis le 17 décembre 2026, et la règle « une offre par adresse » en dépend), on entre directement.
      else if (data.session) { router.push('/'); router.refresh() }
      // Adresse déjà inscrite : Supabase répond sans erreur, avec un utilisateur sans identité.
      else if (data.user && data.user.identities?.length === 0) setError(t('Un compte existe déjà avec cette adresse. Connecte-toi.', 'An account already exists with this address. Log in.'))
      else setInfo(t('Un email vient de t’être envoyé : clique sur le lien qu’il contient pour ouvrir ton compte. Regarde aussi dans les indésirables.', 'An email has just been sent to you: click the link in it to open your account. Check your spam folder too.'))
    }
    setBusy(false)
  }

  const changer = (m: Mode) => { setMode(m); setError(''); setInfo('') }
  const input = 'champ'
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 px-6">
      <h1 className="titre text-[2.3rem]">PhiloDilemme</h1>
      <form onSubmit={submit} className="marge flex w-full flex-col items-start gap-4">
        <input className={input} type="email" autoComplete="email" aria-label="Email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required />
        {mode === 'oubli'
          ? <p className="note">{t('Donne l’adresse de ton compte : tu recevras un lien pour choisir un nouveau mot de passe.', 'Give the address of your account: you will receive a link to choose a new password.')}</p>
          : <input className={input} type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} aria-label={t('Mot de passe', 'Password')} placeholder={t('Mot de passe', 'Password')} value={password} onChange={e => setPassword(e.target.value)} required />}
        {mode === 'signup' && (
          <>
            <input className={input} type="password" autoComplete="new-password" aria-label={t('Confirme le mot de passe', 'Confirm the password')} placeholder={t('Confirme le mot de passe', 'Confirm the password')} value={confirm} onChange={e => setConfirm(e.target.value)} required />
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={age} onChange={e => setAge(e.target.checked)} className="mt-1" />
              {t('J’ai plus de 15 ans', 'I am over 15')}
            </label>
          </>
        )}
        {error && <p role="alert" className="text-sm" style={{ color: 'var(--vert)' }}>{error}</p>}
        {info && <p role="status" className="text-sm" style={{ color: 'var(--gris)' }}>{info}</p>}
        <button disabled={busy} className="bouton" style={{ opacity: busy ? .6 : 1 }}>
          {mode === 'login' ? t('Se connecter', 'Sign in') : mode === 'oubli' ? t('Recevoir le lien', 'Send me the link') : t('Créer un compte', 'Create an account')}
        </button>
      </form>
      <p className="text-xs" style={{ color: 'var(--gris)' }}><a href="/legal" className="underline">{t('Mentions légales et confidentialité', 'Legal notice and privacy')}</a></p>
      {mode === 'login' && <button onClick={() => changer('oubli')} className="lien note">{t('Mot de passe oublié ?', 'Forgotten password?')}</button>}
      <button onClick={() => changer(mode === 'login' ? 'signup' : 'login')} className="lien note">
        {mode === 'login' ? t('Pas encore de compte ? Créer un compte', 'No account yet? Create one') : mode === 'oubli' ? t('Revenir à la connexion', 'Back to sign in') : t('Déjà un compte ? Se connecter', 'Already have an account? Sign in')}
      </button>
      <Link href="/" className="note">{t('Retour à l’accueil', 'Back to the home page')}</Link>
    </main>
  )
}
