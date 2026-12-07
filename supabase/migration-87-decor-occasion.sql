-- Migration 87 (07/12/2026) : interrupteur du décor d'occasion.
-- Quelques jours par an, le site porte un décor de circonstance (11-Décembre d'abord ; calendrier
-- dans src/lib/occasions.js). Le calendrier décide des dates ; ce réglage permet à un administrateur
-- de RETIRER le décor à tout moment (Validation → État du système), sans attendre un déploiement.
-- Actif par défaut : rien ne change tant que personne n'y touche.
-- La table reglages n'est lisible que des membres validés : l'accueil public, vu sans connexion,
-- passe par une fonction qui ne renvoie qu'un oui ou un non.
-- Rejouable.

insert into reglages (cle, actif) values ('decor_occasion', true)
  on conflict (cle) do nothing;

create or replace function decor_occasion_actif() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select actif from reglages where cle = 'decor_occasion'), true)
$$;
revoke all on function decor_occasion_actif() from public;
grant execute on function decor_occasion_actif() to anon, authenticated;

insert into sante_fonctions_ouvertes (nom, raison) values
  ('decor_occasion_actif', 'décor d''occasion : le décor est-il permis ? (oui ou non, lu par toutes les pages, accueil public compris)')
on conflict (nom) do nothing;

-- Vérification :
--   select decor_occasion_actif();                                   -- true
--   select cle, actif from reglages where cle = 'decor_occasion';    -- une ligne, actif = true
