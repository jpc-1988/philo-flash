'use client'
// Une séance avec Socrate. Sert à la fois aux élèves connectés (/chat) et à la démo sans compte (/demo).
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { PlanView, type Plan } from '@/components/PlanView'

type Dilemme = { id: number; notion: string; texte: string }
const MESSAGES: Record<string, string> = {
  paiement: 'Tu as utilisé tes dilemmes gratuits.',
  limite_jour: "Tu as déjà commencé un autre dilemme aujourd'hui. Un seul par jour : reviens demain !",
  deja_fait: "Tu as déjà fait ton dilemme du jour. Ton plan t'attend dans tes archives.",
  limite_messages: "Tu as atteint la limite de messages d'aujourd'hui. Reviens demain !",
  demo_limite: "La démonstration est limitée à une séance par jour. Crée un compte pour continuer : tes trois premiers dilemmes sont gratuits.",
  demo_complet: "La démonstration a atteint son plafond de visiteurs pour aujourd'hui. Reviens demain, ou crée un compte : tes trois premiers dilemmes sont gratuits.",
}
const lire = async (r: Response) => { if (!r.ok) throw new Error((await r.text()) || String(r.status)); return r.json() }

type Msg = { role: 'user' | 'assistant'; content: string }

export function Seance({ dilemme, demo = false }: { dilemme: Dilemme; demo?: boolean }) {
  const router = useRouter()
  const id = dilemme.id
  const api = demo ? '/api/demo' : '/api'
  const [code, setCode] = useState('')
  const [sauvegarde, setSauvegarde] = useState(true)
  const [copie, setCopie] = useState(false)
  async function copier() {
    const texte = [`${dilemme.notion} — ${dilemme.texte}`, ...messages.map(m => `${m.role === 'user' ? 'Élève' : 'Socrate'} : ${m.content}`)].join('\n\n')
    try { await navigator.clipboard.writeText(texte); setCopie(true); setTimeout(() => setCopie(false), 2000) } catch { setError('La copie a échoué : sélectionne le texte à la main.') }
  }

  const [messages, setMessages] = useState<Msg[]>([])
  const [jeton, setJeton] = useState<string | null>(null)
  const [termine, setTermine] = useState(false)
  const [planAttendu, setPlanAttendu] = useState(false)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [planLoading, setPlanLoading] = useState(false)
  const [plan, setPlan] = useState<Plan | null>(null)
  const [error, setError] = useState('')
  const bottom = useRef<HTMLDivElement>(null)
  const ouvert = useRef(false)

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages, plan, planLoading, loading])
  useEffect(() => {
    if (ouvert.current) return
    ouvert.current = true
    fetch(`${api}/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ dilemmeId: id }) })
      .then(lire)
      .then(d => {
        setMessages(d.messages ?? [{ role: 'assistant', content: d.reponse }]); setJeton(d.jeton)
        // Séance reprise alors qu'elle était finie mais que son plan n'avait pas été produit.
        if (d.termine) { setTermine(true); if (d.plan) { setPlanAttendu(true); generatePlan(d.jeton) } }
      })
      .catch((e: Error) => echec(e, 'Impossible de démarrer la séance. Recharge la page.'))
  }, [api, id]) // eslint-disable-line react-hooks/exhaustive-deps

  function echec(e: Error, defaut: string) {
    const c = e.message
    if (MESSAGES[c]) { setCode(c); setError(MESSAGES[c]) } else setError(defaut)
  }

  async function generatePlan(j: string) {
    setPlanLoading(true); setError('')
    try {
      const p: Plan & { sauvegarde?: boolean } = await fetch(`${api}/plan`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jeton: j, dilemmeId: id }) }).then(lire)
      setPlan(p); setSauvegarde(demo || p.sauvegarde !== false)
    } catch (e) {
      console.error('[Philo Flash] plan', e)
      echec(e as Error, "Je n'ai pas pu générer ton plan. Réessaie dans un instant.")
    } finally { setPlanLoading(false) }
  }

  async function send() {
    const text = input.trim()
    if (!text || loading || termine || !jeton) return
    setError(''); setInput('')
    const avant = messages
    setMessages([...avant, { role: 'user', content: text }])
    setLoading(true)
    try {
      const d = await fetch(`${api}/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jeton, message: text, dilemmeId: id }) }).then(lire)
      setMessages([...avant, { role: 'user', content: text }, { role: 'assistant', content: d.reponse }])
      setJeton(d.jeton)
      if (d.termine) {
        setTermine(true)
        if (d.plan) { setPlanAttendu(true); generatePlan(d.jeton) }
      }
    } catch (e: any) {
      setMessages(avant); setInput(text)
      echec(e, 'Une erreur est survenue. Réessaie.')
    } finally { setLoading(false) }
  }

  return (
    <div className="mx-auto flex h-screen max-w-xl flex-col">
      <div className="border-b p-4" style={{ borderColor: 'rgba(107,30,46,.15)', background: '#EDE6D6' }}>
        <p className="titre text-sm uppercase tracking-wide" style={{ color: '#8B5E3C' }}>{dilemme.notion}{demo && ' · démonstration sans compte'}</p>
        <p className="titre text-xl font-semibold" style={{ color: '#6B1E2E' }}>{dilemme.texte}</p>
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.map((m, i) => (
          <div key={i} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
            <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2" style={m.role === 'user' ? { background: '#6B1E2E', color: '#F5F0E8' } : { background: '#EDE6D6' }}>{m.content}</div>
          </div>
        ))}
        {loading && <p className="text-sm" style={{ color: '#8B5E3C' }}>Socrate réfléchit…</p>}
        {planLoading && <p className="text-sm" style={{ color: '#8B5E3C' }}>Socrate prépare ton plan de dissertation et tes fiches… ça prend environ 20 secondes ⏳</p>}
        {plan && <PlanView plan={plan} />}
        {plan && !demo && <p className="text-sm" style={{ color: '#8B5E3C' }}>{sauvegarde ? 'Ton plan et tes fiches sont enregistrés dans tes archives.' : "Ton plan n'a pas pu être enregistré : garde cette page ouverte ou copie-le."}</p>}
        {plan && demo && (
          <div className="rounded-xl p-4" style={{ background: '#EDE6D6' }}>
            <p>Ce plan n&apos;est pas enregistré. Avec un compte, tes plans et tes fiches sont gardés dans tes archives, et tes trois premiers dilemmes sont gratuits.</p>
            <Link href="/login" className="titre mt-3 inline-block rounded-full px-6 py-2 text-lg" style={{ background: '#6B1E2E', color: '#F5F0E8' }}>Créer un compte</Link>
          </div>
        )}
        {termine && !planLoading && (plan || !planAttendu) && (
          <button onClick={() => router.push('/')} className="titre w-full rounded-full px-7 py-3 text-lg" style={demo ? { border: '1px solid rgba(107,30,46,.25)', color: '#6B1E2E' } : { background: '#6B1E2E', color: '#F5F0E8' }}>{demo ? "Retour à l'accueil" : 'Terminer'}</button>
        )}
        {messages.length > 2 && <button onClick={copier} className="self-start text-sm underline" style={{ color: '#8B5E3C' }}>{copie ? 'Dialogue copié' : 'Copier le dialogue'}</button>}
        {error && <p className="text-sm" style={{ color: '#6B1E2E' }}>{error}</p>}
        {code === 'paiement' && <Link href="/tarifs" className="titre inline-block rounded-full px-6 py-2 text-lg" style={{ background: '#6B1E2E', color: '#F5F0E8' }}>Voir les formules</Link>}
        {code === 'deja_fait' && <Link href="/archives" className="titre inline-block rounded-full px-6 py-2 text-lg" style={{ background: '#6B1E2E', color: '#F5F0E8' }}>Voir mes archives</Link>}
        {code.startsWith('demo_') && <Link href="/login" className="titre inline-block rounded-full px-6 py-2 text-lg" style={{ background: '#6B1E2E', color: '#F5F0E8' }}>Créer un compte</Link>}
        {error && planAttendu && !plan && !planLoading && jeton && (
          <button onClick={() => generatePlan(jeton)} className="titre rounded-full px-6 py-2" style={{ background: '#6B1E2E', color: '#F5F0E8' }}>Réessayer</button>
        )}
        <div ref={bottom} />
      </div>
      {!termine && (
        <form onSubmit={e => { e.preventDefault(); send() }} className="flex gap-2 border-t p-3" style={{ borderColor: 'rgba(107,30,46,.15)' }}>
          <textarea value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} rows={2} maxLength={2000} placeholder="Écris ta réponse…" className="flex-1 resize-none rounded-lg border bg-[#EDE6D6] px-3 py-2 outline-none" />
          <button disabled={loading || !jeton} className="titre rounded-full px-5 text-lg" style={{ background: '#6B1E2E', color: '#F5F0E8', opacity: loading || !jeton ? .6 : 1 }}>Envoyer</button>
        </form>
      )}
    </div>
  )
}

