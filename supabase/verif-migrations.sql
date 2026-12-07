-- Vérifier qu'AUCUNE migration n'a été sautée.
--
-- Pourquoi ce fichier : le 02/08, la migration 42 n'avait jamais été exécutée
-- alors que le suivi la disait faite. Personne ne s'en était aperçu — le bouton
-- de dépannage de la double authentification appelait une fonction absente.
-- Le banc d'essai ne peut PAS détecter ça : il rejoue tous les fichiers, il ne
-- sait pas lesquels ont réellement tourné sur la vraie base.
--
-- Principe : chaque migration laisse une TRACE en base (une table, une colonne,
-- une fonction, un déclencheur, une tâche, une politique, un droit). On cherche
-- cette trace. Une ligne « MANQUE » = migration à exécuter.
--
-- Lecture attentive : quelques migrations RÉÉCRIVENT une fonction créée plus
-- tôt. On vérifie alors un morceau du nouveau texte, pas la simple présence —
-- sinon l'ancienne version passerait pour la nouvelle.
--
-- À lancer dans l'éditeur SQL Supabase. Ne modifie rien.

with attendu(num, laisse, present) as (

  select 2, 'politiques Storage du bucket photos',
    exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'photos_lecture')
  union all select 3, 'fonctions mes_contacts() et contacts_de()',
    to_regprocedure('public.mes_contacts()') is not null
  union all select 4, 'envoyer_email() + déclencheur de nouvelle demande',
    to_regprocedure('public.envoyer_email(text,text,text,text)') is not null
    or exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'envoyer_email')
  union all select 5, 'déclencheur profiles_notifie_role',
    exists (select 1 from pg_trigger where tgname = 'profiles_notifie_role' and not tgisinternal)
  union all select 6, 'gabarit_sobre() (remplacé par la 07, la fonction reste)',
    exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'gabarit_sobre')
  union all select 7, 'email de rôle revenu à la charte (gabarit_email)',
    exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname = 'notifie_changement_role' and p.prosrc like '%gabarit_email%')
  union all select 8, 'supprimer_mon_compte()',
    exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'supprimer_mon_compte')
  union all select 9, 'correctif : la photo ne se supprime plus en SQL',
    exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname = 'supprimer_mon_compte' and p.prosrc not like '%storage.objects%')
  union all select 10, 'table demandes_contact',
    to_regclass('public.demandes_contact') is not null
  union all select 11, 'table offres',
    to_regclass('public.offres') is not null
  union all select 12, 'stats_publiques enrichie (par_pays)',
    exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname = 'stats_publiques' and p.prosrc like '%par_pays%')
  union all select 13, 'colonne profiles.rappel_envoye_le + tâche du rappel annuel',
    exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'rappel_envoye_le')
  union all select 14, 'tâche ouverture-promo-octobre',
    exists (select 1 from cron.job where jobname = 'ouverture-promo-octobre')
  union all select 15, 'les 5 tâches d''entretien (relances, purges, garde-vivant)',
    exists (select 1 from cron.job where jobname = 'garde-vivant-brevo')
  union all select 16, 'colonnes profiles.histoire et sujets_cadets',
    exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'sujets_cadets')
  union all select 17, 'colonne profiles.domaine_precision',
    exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'domaine_precision')
  union all select 18, 'outils admin (est_admin, mot de passe temporaire…)',
    exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'admin_mdp_temporaire')
  union all select 19, 'tables annonces + annonce_envois',
    to_regclass('public.annonces') is not null
  union all select 20, 'apercu_profil() (partage)',
    exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'apercu_profil')
  union all select 21, 'apercu_offre() (partage)',
    exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'apercu_offre')
  union all select 22, 'colonne profiles.conseil_theme',
    exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'conseil_theme')
  union all select 23, 'valeur « eleve » dans le type situation_t',
    exists (select 1 from pg_enum e join pg_type t on t.oid = e.enumtypid where t.typname = 'situation_t' and e.enumlabel = 'eleve')
  union all select 24, 'handle_new_user() gère la situation « élève »',
    exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname = 'handle_new_user' and p.prosrc like '%situation%')
  union all select 25, 'table offre_fichiers (pièces jointes)',
    to_regclass('public.offre_fichiers') is not null
  union all select 26, 'tâche purge-offres-cloturees',
    exists (select 1 from cron.job where jobname = 'purge-offres-cloturees')
  union all select 27, 'table reglages (interrupteur des emails admins)',
    to_regclass('public.reglages') is not null
  union all select 28, 'table push_abonnements',
    to_regclass('public.push_abonnements') is not null
  union all select 29, 'politique de mise à jour des abonnements push',
    exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'push_abonnements' and policyname = 'push_abo_maj')
  union all select 30, 'droits service_role sur push_abonnements',
    has_table_privilege('service_role', 'public.push_abonnements', 'select')
  union all select 31, 'les 4 tâches push + relance corrigée',
    exists (select 1 from cron.job where jobname = 'push-rappels-quotidiens')
    and exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                where n.nspname = 'public' and p.proname = 'relance_inscriptions_en_attente' and p.prosrc like '%reglage_actif%')
  union all select 32, 'colonne profiles.push_reseau_portee + nom_domaine()',
    exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'push_reseau_portee')
  union all select 33, 'envoyer_push_liste() (envoi par lots de 50)',
    exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'envoyer_push_liste')
  union all select 34, 'valide_le posé uniquement au passage à « validé »',
    exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname = 'protege_colonnes' and p.prosrc like '%valide_le%')
  union all select 35, 'admin_email_etat() (état de confirmation de l''email)',
    exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'admin_email_etat')
  union all select 36, 'table journal + tâche de purge à 12 mois',
    to_regclass('public.journal') is not null
  union all select 37, 'colonne profiles.refuse_le + purge des refus',
    exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'refuse_le')
  union all select 38, 'droits de table rendus au rôle authenticated',
    has_table_privilege('authenticated', 'public.profiles', 'select')
    and has_table_privilege('authenticated', 'public.parcours', 'insert')
  union all select 39, 'droits de table du rôle service_role',
    has_table_privilege('service_role', 'public.profiles', 'select')
    and has_table_privilege('service_role', 'public.annonces', 'select')
  union all select 40, 'vue sante_systeme + tâche mensuelle',
    to_regclass('public.sante_systeme') is not null
    and exists (select 1 from cron.job where jobname = 'controle-sante')
  union all select 41, 'alerter_admins() branchée dans journaliser()',
    exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname = 'journaliser' and p.prosrc like '%alerter_admins%')
  union all select 42, 'admin_retire_2fa() + table sante_fonctions_ouvertes',
    to_regclass('public.sante_fonctions_ouvertes') is not null
    and exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'admin_retire_2fa')
  -- ⚠ ne JAMAIS citer une table créée par une migration dans ce fichier : si
  -- elle manque, tout le contrôle plante au lieu de dire « MANQUE » (vécu
  -- le 23/09 avec sante_fonctions_ouvertes). Passer par pg_proc / to_regclass.
  union all select 52, 'le Fil : publications, réactions, commentaires, signalements, purge des vidéos',
    to_regclass('public.publications') is not null and to_regclass('public.reactions') is not null
    and to_regclass('public.commentaires') is not null and to_regclass('public.signalements') is not null
    and exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'fil_publications')
    and exists (select 1 from cron.job where jobname = 'purge-videos-expirees')
  union all select 53, 'Messages : conversations, membres, messages, purge à 30 jours, temps réel',
    to_regclass('public.conversations') is not null and to_regclass('public.conversation_membres') is not null
    and to_regclass('public.messages') is not null
    and to_regprocedure('mes_conversations()') is not null
    and exists (select 1 from cron.job where jobname = 'purge-messages')
  union all select 54, 'pièces jointes dans les messages (colonnes fichier_*, politiques du bucket pieces)',
    exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'messages' and column_name = 'fichier_chemin')
    and exists (select 1 from pg_policies where tablename = 'objects' and policyname = 'pieces_lecture')
  union all select 55, 'réactions libres sur les messages (contrainte emoji assouplie)',
    exists (select 1 from pg_constraint where conname = 'message_reactions_emoji_check' and pg_get_constraintdef(oid) like '%char_length%')
  union all select 56, 'messagerie : blocages, signalement de message, stockage, photo/description/épinglé de groupe, sondages',
    to_regclass('public.blocages') is not null and to_regclass('public.sondages') is not null
    and to_regprocedure('admin_stockage()') is not null
  union all select 57, 'push : suppression et modification d''un message répercutées sur les notifications',
    to_regprocedure('envoyer_push_liste(uuid[], text, text, text, text, text, jsonb)') is not null
  union all select 58, 'temps réel complet (replica identity full sur messages et conversations) + marque transféré',
    exists (select 1 from pg_class where relname = 'messages' and relreplident = 'f')
    and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'messages' and column_name = 'transfere')
  union all select 59, 'Questions aux anciens : tables questions et reponses, liste_questions, lire_question',
    to_regclass('public.questions') is not null and to_regclass('public.reponses') is not null
    and to_regprocedure('lire_question(bigint)') is not null
  union all select 60, 'bravo sur les questions et les réponses (basculer_bravo élargi)',
    exists (select 1 from pg_proc where proname = 'basculer_bravo' and prosrc like '%reponse%')
  union all select 61, 'questions : pièce jointe, recherche, fermeture automatique (liste_questions à 5 paramètres)',
    to_regprocedure('liste_questions(text, text, integer, timestamptz, text)') is not null
    and exists (select 1 from cron.job where jobname = 'fermer-questions')
  union all select 62, 'plusieurs photos par publication (colonne photos)',
    exists (select 1 from information_schema.columns where table_name = 'publications' and column_name = 'photos')
  union all select 63, 'mode essai des notifications (push_mode_essai, push_essai_comptes)',
    exists (select 1 from reglages where cle = 'push_mode_essai') and to_regclass('push_essai_comptes') is not null
  union all select 64, 'moments (tables moments et moment_vues, rail_moments, purge horaire)',
    to_regclass('moments') is not null and exists (select 1 from cron.job where jobname = 'purge-moments')
  union all select 65, 'moments : réactions rapides et mentions (moment_reactions, colonne mentions)',
    to_regclass('moment_reactions') is not null
    and exists (select 1 from information_schema.columns where table_name = 'moments' and column_name = 'mentions')
  union all select 66, 'événements (evenements, réponses, photos, rappel de la veille)',
    to_regclass('evenements') is not null and exists (select 1 from cron.job where jobname = 'rappel-evenements')
  union all select 67, 'événements : fichiers effacés par déclencheur à la suppression (photos, affiche)',
    exists (select 1 from pg_trigger where tgname = 'evenement_photos_apres_delete')
  union all select 68, 'groupes qu''on peut rejoindre (acces, visibilite, groupe_demandes)',
    to_regclass('groupe_demandes') is not null
    and exists (select 1 from information_schema.columns where table_name = 'conversations' and column_name = 'acces')
  union all select 69, 'temps réel du réseau social (publications, questions, événements, moments, demandes)',
    exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'publications')
  union all select 70, 'comptes de test des notifications gérés dans l''interface (admin_essai_*)',
    to_regprocedure('admin_essai_ajouter(uuid)') is not null
  union all select 71, 'liste des questions avec la pièce jointe (vignette)',
    exists (select 1 from pg_proc where proname = 'liste_questions' and prosrc like '%fichier_chemin%')
  union all select 72, 'tour des nouveautés (tour_version, decouvertes sur profiles)',
    exists (select 1 from information_schema.columns where table_name = 'profiles' and column_name = 'tour_version')
  union all select 73, 'message de bienvenue qui parle du réseau entier (email + notification)',
    exists (select 1 from pg_proc where proname = 'notifie_validation' and prosrc like '%Entrer dans le réseau%')
  union all select 74, 'clôture des offres quotidienne et discrète ; annonce de rentrée non regroupée',
    exists (select 1 from cron.job where jobname = 'cloture-offres' and schedule = '30 5 * * *')
    and exists (select 1 from pg_proc where proname = 'push_rentree_octobre' and prosrc like '%seul%')
  union all select 75, 'conformité après le réseau social (vue sante_systeme étendue, dans_le_cercle en liste blanche)',
    exists (select 1 from sante_fonctions_ouvertes where nom = 'dans_le_cercle')
    and exists (select 1 from pg_policies where tablename = 'push_essai_comptes')
  union all select 87, 'interrupteur du décor d''occasion (réglage decor_occasion, fonction decor_occasion_actif ouverte aux visiteurs)',
    exists (select 1 from reglages where cle = 'decor_occasion') and to_regprocedure('public.decor_occasion_actif()') is not null
  union all select 82, 'bibliothèque « Annales et sujets » (bibliotheque, bibliotheque_liste / proposer / moderer / supprimer)',
    exists (select 1 from pg_proc where proname = 'bibliotheque_proposer') and to_regclass('public.bibliotheque') is not null
  union all select 81, 'retrait d''une photo du carrousel sans toucher au stockage en SQL (carrousel_retirer renvoie le chemin)',
    exists (select 1 from pg_proc where proname = 'carrousel_retirer' and prorettype = 'text'::regtype)
  union all select 80, 'carrousel des promotions (carrousel_photos, carrousel_liste / enregistrer / retirer)',
    exists (select 1 from pg_proc where proname = 'carrousel_liste') and to_regclass('public.carrousel_photos') is not null
  union all select 79, 'connexion par lien email notée au journal (noter_connexion_lien)',
    exists (select 1 from pg_proc where proname = 'noter_connexion_lien')
  union all select 78, 'emails à la charte Latérite (gabarit_email sur fond papier #F4ECDC)',
    exists (select 1 from pg_proc where proname = 'gabarit_email' and prosrc like '%#F4ECDC%')
  union all select 77, 'durée des vocaux et vidéos portée par le message (messages.fichier_duree)',
    exists (select 1 from information_schema.columns where table_name = 'messages' and column_name = 'fichier_duree')
  union all select 76, 'coches parti / reçu / lu façon WhatsApp (recu_le, marquer_recu, mes_conversations avec recu_par et lu_par)',
    exists (select 1 from information_schema.columns where table_name = 'conversation_membres' and column_name = 'recu_le')
    and exists (select 1 from pg_proc where proname = 'mes_conversations' and prosrc like '%recu_par%')
  union all select 51, 'admin_liste_non_confirmes() corrigée (plus d''erreur d''énumération)',
    exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname = 'admin_liste_non_confirmes'
              and p.prosrc like '%is distinct from%')
  union all select 50, 'admin_liste_non_confirmes() + compteur non_confirmes',
    exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname = 'admin_liste_non_confirmes')
    and exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                where n.nspname = 'public' and p.proname = 'admin_etat_systeme'
                  and p.prosrc like '%non_confirmes%')
  union all select 49, 'admin_liste_fantomes() + compteur aligné sur la purge',
    exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname = 'admin_liste_fantomes')
    and exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                where n.nspname = 'public' and p.proname = 'admin_etat_systeme'
                  and p.prosrc like '%statut_compte = ''valide''%')
  union all select 48, 'controle_sante() donne un conseil par catégorie',
    exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname = 'controle_sante' and p.prosrc like '%domaines%')
  union all select 47, 'fonction de déclencheur maj_double_auth_active() verrouillée',
    not has_function_privilege('authenticated', 'maj_double_auth_active()', 'execute')
  union all select 46, 'colonne profiles.double_auth_active tenue par déclencheur',
    exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'double_auth_active')
    and exists (select 1 from pg_trigger where tgname = 'mfa_factors_maj_profil' and not tgisinternal)
  union all select 45, 'la notification d''inscription a son propre interrupteur',
    exists (select 1 from reglages where cle = 'push_inscription_admins')
    and exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                where n.nspname = 'public' and p.proname = 'push_nouvelle_demande'
                  and p.prosrc like '%push_inscription_admins%')
  union all select 44, 'admin_email_etat() renvoie aussi l''état de la double auth',
    exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname = 'admin_email_etat' and p.prosrc like '%mfa_factors%')
  union all select 43, 'vue de santé écrite sans « <> all » (compatible PG 18)',
    case when to_regclass('public.sante_systeme') is null then false
         else pg_get_viewdef('public.sante_systeme'::regclass) not like '%array_agg(sante_fonctions_ouvertes.nom)%'
    end
)
select num                                         as "migration",
       laisse                                      as "trace attendue en base",
       case when present then 'ok' else 'MANQUE' end as "etat"
from attendu
order by present, num;   -- les manquantes remontent en tête
