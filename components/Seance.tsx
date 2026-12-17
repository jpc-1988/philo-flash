'use client'
// Une séance avec Socrate. Sert à la fois aux élèves connectés (/chat) et à la démo sans compte (/demo).
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { BoutonImprimer } from '@/components/BoutonImprimer'
import { PlanView, type Plan } from '@/components/PlanView'
import { TitreDilemme } from '@/components/TitreDilemme'

type Dilemme = { id: number; notion: string; texte: string }
const MESSAGES: Record<string, string> = {
  paiement: 'Tu as utilisé tes dilemmes gratuits.',
  limite_jour: "Tu as un autre dilemme en cours. Termine-le d'abord : il t'attend sur la page d'accueil.",
  deja_fait: "Tu as déjà fait ton dilemme du jour. Ton plan t'attend dans tes archives.",
  complet: "Les comptes de démonstration ont atteint leur plafond de séances pour aujourd'hui. Reviens demain.",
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

  const lienFort = 'bouton'
  return (
    <div className="mx-auto flex h-dvh max-w-[37rem] flex-col">
      <div className="border-b px-6 py-3" style={{ borderColor: 'var(--filet)' }}>
        <p className="note">{dilemme.notion}. Socrate est une intelligence artificielle : il peut se tromper.</p>
        <TitreDilemme texte={dilemme.texte} petit />
      </div>
      <div className="flex-1 overflow-y-auto px-6 py-5">
        {messages.map((m, i) => (
          <p key={i} className={m.role === 'user' ? 'replique replique-eleve' : 'replique'}>{m.content}</p>
        ))}
        {loading && <p className="note italic">Socrate réfléchit…</p>}
        {planLoading && <p className="note italic">Socrate prépare ton plan de dissertation et tes fiches. Cela prend environ vingt secondes.</p>}
        {plan && <div data-imprimable><p className="imprime-seulement note">{dilemme.notion}. {dilemme.texte}</p><PlanView plan={plan} /><BoutonImprimer>Imprimer ou enregistrer ce plan en PDF</BoutonImprimer></div>}
        <div className="mt-5 flex flex-col items-start gap-2">
          {plan && !demo && <p className="note">{sauvegarde ? 'Ton plan et tes fiches sont enregistrés dans tes archives.' : "Ton plan n'a pas pu être enregistré : garde cette page ouverte ou copie-le."}</p>}
          {plan && demo && (
            <div className="marge">
              <p>Ce plan n&apos;est pas enregistré. Avec un compte, tes plans et tes fiches sont gardés dans tes archives, et tes trois premiers dilemmes sont gratuits.</p>
              <Link href="/login" className={lienFort}>Créer un compte</Link>
            </div>
          )}
          {termine && !planLoading && (plan || !planAttendu) && (
            <button onClick={() => router.push('/')} className={demo ? 'lien' : lienFort}>{demo ? "Retour à l'accueil" : 'Terminer'}</button>
          )}
          {messages.length > 2 && <button onClick={copier} className="lien note">{copie ? 'Dialogue copié' : 'Copier le dialogue'}</button>}
          {error && <p className="vert" role="alert">{error}</p>}
          {code === 'paiement' && <Link href="/tarifs" className={lienFort}>Voir les formules</Link>}
          {code === 'deja_fait' && <Link href="/archives" className={lienFort}>Voir mes archives</Link>}
          {code.startsWith('demo_') && <Link href="/login" className={lienFort}>Créer un compte</Link>}
          {error && planAttendu && !plan && !planLoading && jeton && (
            <button onClick={() => generatePlan(jeton)} className={lienFort}>Réessayer</button>
          )}
        </div>
        <div ref={bottom} />
      </div>
      {!termine && (
        <form onSubmit={e => { e.preventDefault(); send() }} className="flex items-end gap-4 border-t px-6 py-3" style={{ borderColor: 'var(--filet)' }}>
          <textarea value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} rows={2} maxLength={2000} placeholder="Écris ta réponse…" aria-label="Ta réponse" className="champ flex-1 resize-none" />
          <button disabled={loading || !jeton} className="bouton bouton-petit">Envoyer</button>
        </form>
      )}
    </div>
  )
}
