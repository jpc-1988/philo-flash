/** Supabase ne répond pas (réseau, projet en pause, erreur 5xx). À distinguer d'un visiteur sans connexion : lui dire « reconnecte-toi » serait faux. */
export const enPanne = (e: { name?: string; status?: number } | null | undefined) => !!e && (e.name === 'AuthRetryableFetchError' || (e.status ?? 0) >= 500)
