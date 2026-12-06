// Un même téléphone, plusieurs membres (téléphone prêté, ordinateur du lycée) :
// ce qui reste SUR L'APPAREIL d'un membre ne doit pas attendre le suivant.
// La base, elle, ne confond jamais deux comptes (RLS) ; ici on s'occupe du
// téléphone : notifications, brouillons, médias gardés, repères d'affichage.
//
// Trois moments :
//  - déconnexion (Mon profil)            → ménage complet, puis rechargement ;
//  - un AUTRE compte arrive (connexion)  → ménage de ce qu'a laissé le précédent ;
//  - fin d'une session courte            → comme une déconnexion.
import { abonnementLocal, abonner, accorderRefus } from "@/lib/push";
import { toutOublier } from "@/lib/memoire";
import { etatCourte, idSession, marquerCourte, oublierCourte } from "@/lib/sessionCourte";

// dernier compte vu sur cet appareil (pour reconnaître un changement de membre)
const CLE_COMPTE = "lsno_compte";
// l'abonnement aux notifications de cet appareil a été retiré PAR NOUS (déconnexion,
// changement de compte) : à rétablir pour le membre suivant dès qu'il est entré
const CLE_RETIREES = "lsno_push_retirees";

// brouillon d'un message : par membre ET par conversation (avant le 06/12 la clé
// ne portait que la conversation : dans un groupe commun, le suivant le retrouvait)
const PREFIXE_BROUILLON = "brouillon-";
export const cleBrouillon = (compte, conversation) => `${PREFIXE_BROUILLON}${compte}-conv-${conversation}`;
const ANCIEN_BROUILLON = /^brouillon-conv-/;

// une opération réseau ne retient jamais la déconnexion plus de quelques secondes
const borne = (promesse, ms = 4000) =>
  Promise.race([Promise.resolve(promesse).catch(() => null), new Promise((ok) => setTimeout(() => ok(null), ms))]);

const clesLocales = () => {
  const cles = [];
  try { for (let i = 0; i < localStorage.length; i++) cles.push(localStorage.key(i)); } catch { /* stockage indisponible */ }
  return cles.filter(Boolean);
};

// Ce que l'appli a écrit sur l'appareil pour un membre, hors notifications.
// `garder` : identifiant du membre dont on conserve les brouillons (celui qui
// vient d'arriver) ; sans lui, tous les brouillons partent.
function effacerTraces(garder = null) {
  toutOublier();   // mémoire d'onglet (lib/memoire.js)
  try {
    for (const cle of clesLocales()) {
      if (!cle.startsWith(PREFIXE_BROUILLON)) continue;
      if (garder && cle.startsWith(`${PREFIXE_BROUILLON}${garder}-`)) continue;
      localStorage.removeItem(cle);
    }
    localStorage.removeItem("lsno_urls_pieces");   // adresses signées des pièces (lib/messages.js)
    localStorage.removeItem("lsno-visite");        // repère « visite du jour » (lib/visites.js) : le suivant compte aussi
  } catch { /* stockage indisponible */ }
  try { sessionStorage.removeItem("lsno_role"); } catch { /* idem */ }   // rôle affiché par la barre d'onglets
  // médias des messages et du fil gardés par le service worker (public/sw.js)
  try { if (typeof caches !== "undefined") caches.delete("lsno-medias-v1").catch(() => {}); } catch { /* idem */ }
  try { navigator.clearAppBadge?.(); } catch { /* non pris en charge */ }
}

// Notifications de CET appareil : elles appartiennent au membre qui s'en va.
// On retire la ligne en base tant que sa session existe, puis l'abonnement du
// navigateur lui-même — sans noter de « refus » : ce n'est pas un choix du
// membre, et l'abonnement silencieux (autorisation déjà accordée) le rétablira
// pour celui qui se connectera ensuite, lui compris. Si la base n'a pas répondu,
// l'adresse est morte quand même : /api/push la purge au premier envoi (404/410).
// Sans cela, la ligne restait au nom du partant (qui recevait toujours ses
// notifications ici) et le suivant ne pouvait pas s'abonner (adresse déjà prise).
async function retirerNotifications(supabase, { compte = null, partout = false, siEtrangere = false } = {}) {
  const abo = await abonnementLocal();
  if (partout && compte) {
    // « tous mes appareils » : aucune ne doit continuer à sonner pour ce compte
    await borne(supabase.from("push_abonnements").delete().eq("profil", compte));
  } else if (abo && siEtrangere) {
    // un autre compte vient d'arriver : si l'abonnement est déjà le sien, on n'y touche pas
    const r = await borne(supabase.from("push_abonnements").select("id").eq("endpoint", abo.endpoint).maybeSingle());
    if (r?.data) return;
  } else if (abo) {
    await borne(supabase.from("push_abonnements").delete().eq("endpoint", abo.endpoint));
  }
  if (abo) {
    await borne(abo.unsubscribe());
    try { localStorage.setItem(CLE_RETIREES, "1"); } catch { /* rien */ }
  }
}

// Le pendant : l'abonnement retiré ci-dessus revient tout seul pour le membre
// qui se connecte ensuite (lui-même compris), sur n'importe quel écran. Sans
// cela il ne revenait qu'en passant par l'accueil ou Mon profil — les seuls
// endroits où l'appli abonne en silence — et un membre qui se déconnecte puis
// se reconnecte aurait perdu ses notifications sans le savoir. Mêmes garde-fous
// que partout (`abonner` silencieux) : autorisation du navigateur déjà accordée,
// pas de refus du membre, pas de session courte. Jamais avant le code de double
// authentification : une session au premier niveau n'a pas encore prouvé qui elle est.
async function retablirNotifications(supabase, compte) {
  try {
    if (localStorage.getItem(CLE_RETIREES) !== "1") return;
    if (await abonnementLocal()) { localStorage.removeItem(CLE_RETIREES); return; }
    const { data: niveau } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (niveau?.nextLevel === "aal2" && niveau.currentLevel !== "aal2") return;
    if (await abonner(supabase, compte, { silencieux: true })) localStorage.removeItem(CLE_RETIREES);
  } catch { /* non pris en charge, hors ligne : on repassera */ }
}

// Déconnexion de CET appareil (ou de tous : `partout`), puis rechargement
// complet : les mémoires des modules (rôle, non-lus, carnet…) repartent de zéro
// et les cookies partent à coup sûr — même raison que la navigation complète
// après connexion (10/07).
export async function deconnecter(supabase, { partout = false, vers = "/" } = {}) {
  let compte = null;
  try { compte = (await supabase.auth.getSession()).data.session?.user?.id ?? null; } catch { /* rien */ }
  await retirerNotifications(supabase, { compte, partout }).catch(() => {});
  effacerTraces();
  // « local » : seule la session de cet appareil se ferme (avant le 06/12, la
  // portée par défaut, « global », déconnectait aussi tous les autres appareils)
  await borne(supabase.auth.signOut({ scope: partout ? "global" : "local" }), 6000);
  // filet : si la fermeture n'a pas abouti (réseau figé), les cookies partent quand même
  document.cookie.split(";").forEach((c) => {
    const nom = c.split("=")[0].trim();
    if (nom.startsWith("sb-")) document.cookie = `${nom}=; path=/; max-age=0`;
  });
  oublierCourte();
  window.location.assign(vers);
}

// Une session vient de s'établir (ou est constatée au chargement) pour `compte` :
// si le dernier compte vu sur l'appareil était un autre, on efface ce qu'il a
// laissé. Appelée par les écrans de connexion AVANT d'entrer, et par la veille.
export async function compteEtabli(supabase, compte) {
  if (!compte) return;
  let dernier = null;
  try { dernier = localStorage.getItem(CLE_COMPTE); } catch { return; }
  if (dernier === compte) return;
  try { localStorage.setItem(CLE_COMPTE, compte); } catch { /* rien */ }
  if (!dernier) {
    // premier passage depuis que l'appareil tient ce repère : les brouillons à
    // l'ancienne clé sont ceux du membre qui est là, on les lui garde
    try {
      for (const cle of clesLocales()) {
        if (!ANCIEN_BROUILLON.test(cle)) continue;
        localStorage.setItem(cleBrouillon(compte, cle.replace(ANCIEN_BROUILLON, "")), localStorage.getItem(cle));
        localStorage.removeItem(cle);
      }
    } catch { /* rien */ }
    accorderRefus(compte, true);
    return;
  }
  accorderRefus(compte, false);
  effacerTraces(compte);
  await retirerNotifications(supabase, { siEtrangere: true }).catch(() => {});
}

// Fin de connexion par mot de passe : ménage si le compte a changé, puis repère
// de session courte selon la case « Rester connecté ».
export async function entrer(supabase, session, rester) {
  if (!session) return;
  await compteEtabli(supabase, session.user?.id);
  if (rester) oublierCourte(); else marquerCourte(idSession(session.access_token));
}

// Écran de connexion atteint parce qu'une session courte s'est terminée
// (?fin=1) : le middleware a retiré les cookies, reste le ménage de l'appareil.
// Seulement s'il n'y a vraiment plus de session — l'adresse peut être tapée à
// la main par un membre connecté, à qui on ne doit rien effacer.
export async function apresFin(supabase) {
  const { data: { session } } = await supabase.auth.getSession();
  if (session) return;
  await retirerNotifications(supabase).catch(() => {});
  effacerTraces();
}

// Veille (VeilleSession) : au chargement, au retour sur l'onglet, chaque minute.
export async function veiller(supabase) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return;
  // lecture du repère et décision dans le même souffle (aucune attente entre
  // les deux) : un écran de connexion en train de poser le sien ne peut pas
  // se le faire effacer
  const etat = etatCourte(idSession(session.access_token));
  if (etat === "finie") { await deconnecter(supabase, { vers: "/connexion?fin=1" }); return; }
  if (etat === "autre") oublierCourte();   // repère d'une session disparue
  await compteEtabli(supabase, session.user.id);
  await retablirNotifications(supabase, session.user.id);
}
