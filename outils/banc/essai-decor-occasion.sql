-- Essai au banc : interrupteur du décor d'occasion (migration 87).
--   npm run banc -- outils/banc/essai-decor-occasion.sql
-- Un visiteur sans compte lit l'état par la fonction (oui / non) mais ne lit ni ne modifie la table ;
-- la fonction suit le réglage, et répond « oui » si la ligne manque.

select 'réglage posé par la migration : ' || actif || ' (attendu true)' from reglages where cle = 'decor_occasion';

set role anon;
select 'visiteur : decor_occasion_actif() = ' || decor_occasion_actif() || ' (attendu true)';
do $$ begin
  perform 1 from reglages;
  raise exception 'ÉCHEC : la table reglages est lisible sans compte';
exception when others then
  if sqlerrm like '%ÉCHEC%' then raise; end if;
  raise notice 'ok : table reglages fermée au visiteur (%)', sqlerrm;
end $$;
reset role;

update reglages set actif = false where cle = 'decor_occasion';
set role anon;
select 'décor retiré, visiteur : ' || decor_occasion_actif() || ' (attendu false)';
reset role;

delete from reglages where cle = 'decor_occasion';
select 'ligne absente : ' || decor_occasion_actif() || ' (attendu true : sans réglage, le calendrier décide seul)';
insert into reglages (cle, actif) values ('decor_occasion', true);

select 'santé : ' || count(*) || ' fonction ouverte hors liste blanche (attendu 0)'
  from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace and ns.nspname = 'public'
 where p.proname = 'decor_occasion_actif' and not exists (select 1 from sante_fonctions_ouvertes o where o.nom = p.proname);
