'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useT } from '@/components/Langue'

export default function LoginPage() {
  const router = useRouter()
  const t = useT()
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [age, setAge] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)

  // Lien de confirmation refusé (expiré ou déjà utilisé) : /auth/confirm renvoie ici.
  useEffect(() => {
    if (new URLSearchParams(location.search).get('lien') === 'expire')
      setError(t('Ce lien de confirmation a expiré ou a déjà servi. Si ton compte est confirmé, connecte-toi ; sinon inscris-toi de nouveau.', 'This confirmation link has expired or was already used. If your account is confirmed, log in; otherwise sign up again.'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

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
      if (error) setError(error.message)
      // Sans confirmation par email (réglage Supabase actuel), le compte est ouvert tout de suite : on entre directement.
      else if (data.session) { router.push('/'); router.refresh() }
      // Adresse déjà inscrite : Supabase répond sans erreur, avec un utilisateur sans identité.
      else if (data.user && data.user.identities?.length === 0) setError(t('Un compte existe déjà avec cette adresse. Connecte-toi.', 'An account already exists with this address. Log in.'))
      else setInfo(t('Un email vient de t’être envoyé : clique sur le lien qu’il contient pour ouvrir ton compte. Regarde aussi dans les indésirables.', 'An email has just been sent to you: click the link in it to open your account. Check your spam folder too.'))
    }
    setBusy(false)
  }

  const input = 'champ'
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 px-6">
      <h1 className="titre text-[2.3rem]">Philo Flash</h1>
      <form onSubmit={submit} className="marge flex w-full flex-col items-start gap-4">
        <input className={input} type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required />
        <input className={input} type="password" placeholder={t('Mot de passe', 'Password')} value={password} onChange={e => setPassword(e.target.value)} required />
        {mode === 'signup' && (
          <>
            <input className={input} type="password" placeholder={t('Confirme le mot de passe', 'Confirm the password')} value={confirm} onChange={e => setConfirm(e.target.value)} required />
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={age} onChange={e => setAge(e.target.checked)} className="mt-1" />
              {t('J’ai plus de 15 ans', 'I am over 15')}
            </label>
          </>
        )}
        {error && <p className="text-sm" style={{ color: 'var(--vert)' }}>{error}</p>}
        {info && <p className="text-sm" style={{ color: 'var(--gris)' }}>{info}</p>}
        <button disabled={busy} className="bouton" style={{ opacity: busy ? .6 : 1 }}>
          {mode === 'login' ? t('Se connecter', 'Sign in') : t('Créer un compte', 'Create an account')}
        </button>
      </form>
      <p className="text-xs" style={{ color: 'var(--gris)' }}><a href="/legal" className="underline">{t('Mentions légales et confidentialité', 'Legal notice and privacy')}</a></p>
      <button onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(''); setInfo('') }} className="lien note">
        {mode === 'login' ? t('Pas encore de compte ? Créer un compte', 'No account yet? Create one') : t('Déjà un compte ? Se connecter', 'Already have an account? Sign in')}
      </button>
    </main>
  )
}
