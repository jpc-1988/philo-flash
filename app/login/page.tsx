'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { OwlLogo } from '@/components/OwlLogo'

export default function LoginPage() {
  const router = useRouter()
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [age, setAge] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(''); setInfo('')
    if (mode === 'signup') {
      if (password.length < 8) return setError('Le mot de passe doit contenir au moins 8 caractères.')
      if (password !== confirm) return setError('Les mots de passe ne correspondent pas.')
      if (!age) return setError('Tu dois confirmer avoir plus de 15 ans.')
    }
    setBusy(true)
    const supabase = createClient()
    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) setError('Email ou mot de passe incorrect.')
      else { router.push('/'); router.refresh() }
    } else {
      const { error } = await supabase.auth.signUp({
        email, password,
        options: { emailRedirectTo: `${location.origin}/auth/callback` },
      })
      if (error) setError(error.message)
      else setInfo('Vérifie tes emails pour confirmer ton compte.')
    }
    setBusy(false)
  }

  const input = 'w-full rounded-lg border bg-[#EDE6D6] px-4 py-3 outline-none'
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col items-center justify-center gap-6 px-5">
      <OwlLogo size={72} />
      <h1 className="titre text-4xl font-semibold" style={{ color: '#6B1E2E' }}>Philo Flash</h1>
      <form onSubmit={submit} className="flex w-full flex-col gap-3">
        <input className={input} type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required />
        <input className={input} type="password" placeholder="Mot de passe" value={password} onChange={e => setPassword(e.target.value)} required />
        {mode === 'signup' && (
          <>
            <input className={input} type="password" placeholder="Confirme le mot de passe" value={confirm} onChange={e => setConfirm(e.target.value)} required />
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={age} onChange={e => setAge(e.target.checked)} className="mt-1" />
              J&apos;ai plus de 15 ans
            </label>
          </>
        )}
        {error && <p className="text-sm" style={{ color: '#6B1E2E' }}>{error}</p>}
        {info && <p className="text-sm" style={{ color: '#8B5E3C' }}>{info}</p>}
        <button disabled={busy} className="titre rounded-full px-7 py-3 text-lg" style={{ background: '#6B1E2E', color: '#F5F0E8', opacity: busy ? .6 : 1 }}>
          {mode === 'login' ? 'Se connecter' : 'Créer un compte'}
        </button>
      </form>
      <p className="text-xs" style={{ color: "#8B5E3C" }}><a href="/legal" className="underline">Mentions légales et confidentialité</a></p>
      <button onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(''); setInfo('') }} className="text-sm underline" style={{ color: '#8B5E3C' }}>
        {mode === 'login' ? 'Pas encore de compte ? Créer un compte' : 'Déjà un compte ? Se connecter'}
      </button>
    </main>
  )
}
