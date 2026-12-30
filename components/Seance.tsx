'use client'
// Une séance avec Socrate (/chat).
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { BoutonImprimer } from '@/components/BoutonImprimer'
import { PlanView, type Plan } from '@/components/PlanView'
import { TitreDilemme } from '@/components/TitreDilemme'
import { useLangue, useT } from '@/components/Langue'
import { insecables } from '@/lib/typographie'
import { danger, DETRESSE_EN } from '@/lib/socrate/detresse'
import { DETRESSE } from '@/lib/socrate/textes'

type Dilemme = { id: number; notion: string; texte: string }
const MESSAGES: Record<string, string> = {
  paiement: 'Tu as utilisé tes dilemmes gratuits.',
  limite_jour: "Tu as un autre dilemme en cours. Termine-le d'abord : il t'attend sur la page d'accueil.",
  deja_fait: 'Tu as déjà fait ce dilemme. Ton plan est dans tes archives.',
  jour_fait: "Tu as déjà fait ton dilemme d'aujourd'hui. Le prochain arrive demain.",
  complet: "Les comptes de démonstration ont atteint leur plafond de séances pour aujourd'hui. Reviens demain.",
  limite_messages: "Tu as atteint la limite de messages d'aujourd'hui. Reviens demain !",
  plafond_jour: "PhiloDilemme a atteint son plafond d'utilisation pour aujourd'hui. Reviens demain : une séance commencée est gardée.",
  plafond_mois: "PhiloDilemme a atteint son plafond d'utilisation pour ce mois-ci. Reviens le mois prochain : une séance commencée est gardée.",
  plan_fait: 'Ton plan est déjà enregistré dans tes archives.',
  seance_terminee: "Cette séance est terminée. Retourne à l'accueil pour la suite.",
  'Non connecté': 'Ta connexion a expiré. Reconnecte-toi : ta séance est gardée.',
}
const MESSAGES_EN: Record<string, string> = {
  paiement: 'You have used your free dilemmas.',
  limite_jour: 'You have another dilemma in progress. Finish it first: it is waiting on the home page.',
  deja_fait: 'You have already done this dilemma. Your outline is in your archive.',
  jour_fait: 'You have already done today’s dilemma. The next one comes tomorrow.',
  complet: 'Demonstration accounts have reached their session limit for today. Please come back tomorrow.',
  limite_messages: 'You have reached today’s message limit. Come back tomorrow!',
  plafond_jour: 'PhiloDilemme has reached its usage cap for today. Come back tomorrow: a session you have started is kept.',
  plafond_mois: 'PhiloDilemme has reached its usage cap for this month. Come back next month: a session you have started is kept.',
  plan_fait: 'Your outline is already saved in your archive.',
  seance_terminee: 'This session is over. Go back to the home page to continue.',
  'Non connecté': 'Your sign-in has expired. Sign in again: your session is kept.',
}
const lire = async (r: Response) => { if (!r.ok) throw new Error((await r.text()) || String(r.status)); return r.json() }

type Msg = { role: 'user' | 'assistant'; content: string }

/** Les numéros d'aide s'appellent d'un geste sur un téléphone. Le 15 et le 112 ne sont des numéros que dans le message d'aide. */
function Texte({ children: texte }: { children: string }) {
  const numeros = texte === DETRESSE ? /(3114|\b15\b|\b112\b)/ : texte === DETRESSE_EN ? /(\b988\b|116 123)/ : /(\b3114\b|0 800 235 236)/
  return <>{texte.split(numeros).map((m, i) => i % 2 ? <a key={i} href={`tel:${m.replace(/ /g, '')}`} className="underline">{m}</a> : insecables(m))}</>
}

export function Seance({ dilemme: dilemmeFr, anglaisPossible = false }: { dilemme: Dilemme; anglaisPossible?: boolean }) {
  // Séance en anglais (compte invité, dilemme traduit) : le serveur renvoie alors le dilemme traduit.
  const [traduit, setTraduit] = useState<Dilemme | null>(null)
  const dilemme = traduit ?? dilemmeFr
  const en = !!traduit
  const router = useRouter()
  const t = useT(), l = useLangue()
  const id = dilemmeFr.id
  const [code, setCode] = useState('')
  const [sauvegarde, setSauvegarde] = useState(true)
  const [copie, setCopie] = useState(false)
  const [nonGardee, setNonGardee] = useState(false)
  const [perdue, setPerdue] = useState(false)
  async function copier() {
    const texte = [`${dilemme.notion} — ${dilemme.texte}`, ...messages.map(m => `${m.role === 'user' ? (en ? 'Visitor' : 'Élève') : 'Socrate'}${en ? ':' : ' :'} ${m.content}`)].join('\n\n')
    try { await navigator.clipboard.writeText(texte); setCopie(true); setTimeout(() => setCopie(false), 2000) } catch { setError(t('La copie a échoué : sélectionne le texte à la main.', 'Copy failed: select the text by hand.')) }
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
    fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ dilemmeId: id }) })
      .then(lire)
      .then(d => {
        if (d.dilemme) setTraduit(d.dilemme)
        setPerdue(!!d.perdue)
        setMessages(d.messages ?? [{ role: 'assistant', content: d.reponse }]); setJeton(d.jeton)
        // Séance reprise alors qu'elle était finie mais que son plan n'avait pas été produit.
        if (d.termine) { setTermine(true); if (d.plan) { setPlanAttendu(true); generatePlan(d.jeton) } }
      })
      .catch((e: Error) => echec(e, t('Impossible de démarrer la séance. Recharge la page.', 'The session could not start. Reload the page.')))
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  function echec(e: Error, defaut: string) {
    const c = e.message
    if (MESSAGES[c]) { setCode(c); setError((l === 'en' && MESSAGES_EN[c]) || insecables(MESSAGES[c])) } else setError(defaut)
  }

  async function generatePlan(j: string) {
    setPlanLoading(true); setError(''); setCode('')
    try {
      const p: Plan & { sauvegarde?: boolean } = await fetch('/api/plan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jeton: j, dilemmeId: id }) }).then(lire)
      setPlan(p); setSauvegarde(p.sauvegarde !== false)
    } catch (e) {
      console.error('[PhiloDilemme] plan', e)
      echec(e as Error, t("Je n'ai pas pu générer ton plan. Réessaie dans un instant.", 'Your outline could not be generated. Try again in a moment.'))
    } finally { setPlanLoading(false) }
  }

  async function send() {
    const text = input.trim()
    if (!text || loading || termine || !jeton) return
    if (text.length > 2000) return setError(t('Ton message dépasse 2 000 caractères : raccourcis-le.', 'Your message is over 2,000 characters: please shorten it.')) // possible après un envoi raté, quand deux textes sont réunis
    setError(''); setCode(''); setInput('')
    const avant = messages
    setMessages([...avant, { role: 'user', content: text }])
    setLoading(true)
    try {
      const d = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jeton, message: text, dilemmeId: id }) }).then(lire)
      setMessages([...avant, { role: 'user', content: text }, { role: 'assistant', content: d.reponse }])
      setJeton(d.jeton); setNonGardee(d.gardee === false)
      if (d.termine) {
        setTermine(true)
        if (d.plan) { setPlanAttendu(true); generatePlan(d.jeton) }
      }
    } catch (e: any) {
      // Réseau coupé, connexion expirée, service en panne : le serveur n'a pas lu le message. Un danger reçoit quand même les numéros, jamais « réessaie ».
      if (danger(text)) { setMessages([...avant, { role: 'user', content: text }, { role: 'assistant', content: en ? DETRESSE_EN : DETRESSE }]); setTermine(true); return }
      setMessages(avant); setInput(ecrit => (ecrit.trim() ? `${text}\n\n${ecrit}` : text)) // garder aussi ce qu'il a écrit en attendant
      echec(e, t('Une erreur est survenue. Réessaie.', 'Something went wrong. Try again.'))
    } finally { setLoading(false) }
  }

  const lienFort = 'bouton'
  return (
    <div className="mx-auto flex h-dvh max-w-[37rem] flex-col">
      {/* Séance peut-être en anglais : l'énoncé reste masqué jusqu'à la réponse du serveur, pour ne pas montrer le français une seconde. */}
      <div className="border-b px-6 py-3" style={{ borderColor: 'var(--filet)', visibility: anglaisPossible && !traduit && messages.length === 0 && !error ? 'hidden' : 'visible' }}>
        <p className="note">{dilemme.notion}. {t('Socrate est une intelligence artificielle : il peut se tromper.', en ? 'Socrate is an artificial intelligence: he can be wrong.' : 'Socrate is an artificial intelligence: he can be wrong. The dialogue is in French.')} {en ? <>If you are not doing well, <a href="https://findahelpline.com" target="_blank" rel="noreferrer" className="underline">free helplines by country</a>.</> : <Texte>{t('Si tu ne vas pas bien : 3114, gratuit, jour et nuit.', 'If you are not doing well: 3114 in France, free, day and night.')}</Texte>}</p>
        <div lang={en ? 'en' : 'fr'}><TitreDilemme texte={dilemme.texte} petit /></div>
      </div>
      <div className="flex-1 overflow-y-auto px-6 py-5">
        <div lang={en ? 'en' : 'fr'} role="log" aria-live="polite">
        {messages.map((m, i) => (
          <p key={i} className={m.role === 'user' ? 'replique replique-eleve' : 'replique'}>{m.role === 'user' ? insecables(m.content) : <Texte>{m.content}</Texte>}</p>
        ))}
        </div>
        {loading && <p role="status" className="note italic">{t('Socrate réfléchit…', 'Socrate is thinking…')}</p>}
        {planLoading && <p role="status" className="note italic">{t('Socrate prépare ton plan de dissertation et tes fiches. Cela prend environ vingt secondes.', 'Socrate is preparing your essay outline and your author notes. This takes about twenty seconds.')}</p>}
        {plan && <div data-imprimable><p className="imprime-seulement note">{dilemme.notion}. {insecables(dilemme.texte)}</p><PlanView plan={plan} /><BoutonImprimer>{t('Imprimer ou enregistrer ce plan en PDF', 'Print or save this outline as PDF')}</BoutonImprimer></div>}
        <div className="mt-5 flex flex-col items-start gap-2">
          {plan && <p className="note">{sauvegarde ? t('Ton plan et tes fiches sont enregistrés dans tes archives.', 'Your outline and author notes are saved in your archive.') : t("Ton plan n'a pas pu être enregistré : garde cette page ouverte ou copie-le.", 'Your outline could not be saved: keep this page open or copy it.')}</p>}
          {termine && !planLoading && (plan || !planAttendu) && (
            <button onClick={() => router.push('/')} className={lienFort}>{t('Terminer', 'Finish')}</button>
          )}
          {messages.length > 2 && <button onClick={copier} className="lien note">{copie ? t('Dialogue copié', 'Dialogue copied') : t('Copier le dialogue', 'Copy the dialogue')}</button>}
          {perdue && messages.length < 2 && <p className="note" role="status">{t('Ta conversation précédente n’a pas pu être relue : la séance reprend du début.', 'Your previous conversation could not be read again: the session starts over.')}</p>}
          {nonGardee && <p className="note" role="status">{t('Ta séance n’a pas pu être enregistrée. Garde cette page ouverte : si tu la fermes, tes derniers messages seront perdus.', 'Your session could not be saved. Keep this page open: if you close it, your last messages will be lost.')}</p>}
          {error && <p className="vert" role="alert">{error}</p>}
          {code === 'paiement' && <Link href="/tarifs" className={lienFort}>{t('Voir les formules', 'See the plans')}</Link>}
          {(code === 'deja_fait' || code === 'jour_fait' || code === 'plan_fait') && <Link href="/archives" className={lienFort}>{t('Voir mes archives', 'Open my archive')}</Link>}
          {code === 'Non connecté' && <Link href="/login" className={lienFort}>{t('Me reconnecter', 'Sign in again')}</Link>}
          {error && code !== 'plan_fait' && planAttendu && !plan && !planLoading && jeton && (
            <button onClick={() => generatePlan(jeton)} className={lienFort}>{t('Réessayer', 'Try again')}</button>
          )}
        </div>
        <div ref={bottom} />
      </div>
      {!termine && (
        <form onSubmit={e => { e.preventDefault(); send() }} className="flex items-end gap-4 border-t px-6 py-3" style={{ borderColor: 'var(--filet)' }}>
          <textarea value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} rows={2} maxLength={2000} placeholder={t('Écris ta réponse…', en ? 'Write your answer…' : 'Write your answer, in French…')} aria-label={t('Ta réponse', 'Your answer')} className="champ flex-1 resize-none" />
          <button disabled={loading || !jeton} className="bouton bouton-petit">{t('Envoyer', 'Send')}</button>
        </form>
      )}
    </div>
  )
}
