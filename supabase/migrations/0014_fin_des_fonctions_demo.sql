-- Avant la vente réelle : les deux fonctions du parcours d'achat simulé disparaissent (annoncé dans 0004).
-- activer_acces_demo offrait une formule sans payer (déjà fermée à tous depuis 0008) ; resilier_demo ne servait qu'aux formules simulées.
-- La table subscriptions n'est plus écrite que par le serveur, après un avis signé de Stripe.
drop function if exists public.activer_acces_demo(text);
drop function if exists public.resilier_demo();
