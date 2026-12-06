"use client";

import { useEffect, useState } from "react";
import { creerClientNavigateur } from "@/lib/supabase/client";

// Le tour de bienvenue (migration 72 ; appelé « tour des nouveautés » à sa
// sortie, fin septembre — rebaptisé le 06/12, quand ces écrans ont cessé
// d'être des nouveautés) : ce qu'on montre, et ce que le compte a déjà vu.
// Au 06/12, 183 comptes validés sur 257 ne l'avaient pas encore vu : il reste
// la seule présentation guidée du réseau pour eux et pour chaque nouvel inscrit.
// La version augmente quand on ajoute des nouveautés : seuls ceux qui ne l'ont
// pas vue la reçoivent — et ils revoient tout le tour, pas seulement les
// ajouts (choix du 04/10).
// v2 (04/10) : bibliothèque « Annales et sujets » ; carte « Ta promo » pour
// les délégués et admins (photos du carrousel, relecture des documents).
// 06/12 : carte « L'annuaire » ajoutée en tête SANS changer la version — elle
// est là pour ceux qui découvrent, pas pour faire repasser le tour aux autres.
export const TOUR_VERSION = 2;

// Toutes les fiches du mode d'emploi (page /mode-emploi), dans l'ordre de la
// page et rangées en trois parties. Celles marquées `tour` forment le tour de
// bienvenue, dans ce même ordre : l'annuaire d'abord (le cœur du réseau, ajouté
// en tête le 06/12), puis le réseau social. Les autres ne sont que sur la page :
// un tour de quinze cartes, personne ne le finirait.
// Images : captures de téléphone 824 × 1678 dans public/img/tour — des fichiers
// PUBLICS (servis sans connexion) : jamais de vrai membre dessus, les noms et
// les photos y sont fictifs.
export const PARTIES = [
  { cle: "trouver", titre: "Trouver et contacter" },
  { cle: "participer", titre: "Participer" },
  { cle: "regler", titre: "Régler" },
];

const FICHES = [
  { cle: "annuaire", partie: "trouver", tour: true, titre: "L’annuaire", accroche: "Tous les anciens du lycée, à portée de main.", image: "/img/tour/annuaire.jpg", lien: "/annuaire",
    points: ["Cherche un nom, une école, une ville ou une spécialité.", "Filtre par domaine, par promotion ou par pays.", "Ouvre une fiche : parcours, conseil aux cadets, contacts."] },
  { cle: "contacter", partie: "trouver", titre: "Contacter un ancien", accroche: "Ses coordonnées, selon ce qu’il a choisi de montrer.", image: "/img/tour/contacter.jpg", lien: "/annuaire",
    points: ["Contact visible : un tap ouvre WhatsApp, l’email ou LinkedIn.", "Contact « sur demande » : envoie ta demande avec un mot, il accepte ou non.", "« Message » lui écrit directement ; « Partager » envoie sa fiche à un camarade."] },
  { cle: "offres", partie: "trouver", titre: "Offres et opportunités", accroche: "Stages, emplois, bourses, concours : ce que les anciens repèrent pour toi.", image: "/img/tour/offres.jpg", lien: "/offres",
    points: ["Filtre par type, et mets l’échéance la plus proche en premier.", "Publie la tienne, avec un PDF ou une image si ça aide.", "Partage une offre à un camarade d’un tap."] },
  { cle: "conseils", partie: "trouver", titre: "Conseils aux cadets", accroche: "Ce que les anciens auraient aimé savoir, rangé par thème.", image: "/img/tour/conseils.jpg", lien: "/conseils",
    points: ["Orientation, bourses, prépa, études à l’étranger : choisis un thème.", "Chaque conseil mène au profil de celui qui l’a écrit.", "Le tien s’écrit dans Mon profil, « Ce que je transmets »."] },

  { cle: "fil", partie: "participer", tour: true, titre: "Le Fil", accroche: "Ce qui se passe dans le réseau, en une page.", image: "/img/tour/fil.jpg", lien: "/fil",
    points: ["Publie un texte, jusqu’à dix photos ou une vidéo courte.", "Choisis qui voit : tout le réseau, ta promo ou ton domaine.", "Bravo, commentaires, et @ pour mentionner quelqu’un."] },
  { cle: "messages", partie: "participer", tour: true, titre: "Messages", accroche: "Écris à une personne ou à un groupe, en direct.", image: "/img/tour/messages.jpg", lien: "/messages",
    points: ["Photos, PDF, vocaux, sondages : tout passe.", "Glisse un message vers la droite pour y répondre.", "Appui long pour réagir, transférer, épingler, copier."] },
  { cle: "questions", partie: "participer", tour: true, titre: "Questions aux anciens", accroche: "Tu hésites ? Quelqu’un est passé par là.", image: "/img/tour/questions.jpg", lien: "/questions",
    points: ["Pose ta question à visage découvert ou en anonyme.", "Les anciens répondent, tu retiens la meilleure réponse.", "Joins une photo ou un PDF quand ça aide."] },
  { cle: "moments", partie: "participer", tour: true, titre: "Moments", accroche: "Une photo ou une vidéo qui vit 24 h, 3 jours ou 7 jours.", image: "/img/tour/moments.jpg", lien: "/fil",
    points: ["Le rail en haut du Fil : un anneau bleu, c’est du nouveau.", "Réagis d’un emoji ou réponds en privé sans quitter.", "Garde un moment en publication d’un tap, avant qu’il s’efface."] },
  { cle: "evenements", partie: "participer", tour: true, titre: "Événements", accroche: "Dîners de promo, visios, retrouvailles.", image: "/img/tour/evenements.jpg", lien: "/evenements",
    points: ["Dis « J’y vais », ajoute-le à ton agenda.", "Un rappel la veille, et si la date change.", "Après coup, les participants y déposent leurs photos."] },
  { cle: "groupes", partie: "participer", tour: true, titre: "Groupes", accroche: "Rejoins des groupes, ou ouvre le tien.", image: "/img/tour/groupes.jpg", lien: "/messages/groupes",
    points: ["« Découvrir des groupes » dans Messages : ouverts ou sur demande.", "Le créateur accepte qui entre, d’un tap.", "Rends ton groupe visible dans ses réglages."] },
  { cle: "bibliotheque", partie: "participer", tour: true, titre: "Annales et sujets", accroche: "Les sujets du bac et de l’école, gardés par les anciens pour les cadets.", image: "/img/tour/bibliotheque.jpg", lien: "/bibliotheque",
    points: ["Annales, devoirs, cours et corrigés, par matière, classe et année.", "Tu en as un ? Propose-le, fichier ou lien : un délégué relit, puis c’est publié.", "Depuis l’accueil, Conseils ou Offres : « Annales »."] },
  { cle: "promo", partie: "participer", tour: true, titre: "Ta promo", accroche: "Ses photos dans le carrousel, et la relecture des documents : c’est toi.", image: "/img/tour/promo.jpg", lien: "/admin#sec-bibliotheque", roles: ["delegue", "admin"],
    points: ["Dans Validation : deux photos de ta promo, avec leur titre, dans « Le lycée, en images ».", "Les documents proposés passent par toi : publier, ou refuser avec un mot.", "Ce que tu proposes toi-même est publié d’emblée."] },

  { cle: "profil", partie: "regler", titre: "Mon profil", accroche: "Dis qui tu es : c’est ce qui t’ouvre le réseau.", image: "/img/tour/profil.jpg", lien: "/mon-profil",
    points: ["Photo, ville, pays et une ligne sur toi : le minimum pour publier, écrire ou demander un contact.", "Pour chaque contact, tu choisis qui le voit : Membres, Demande ou Masqué.", "Ton parcours, ton conseil, ton histoire — et « Je réponds aux cadets » si tu veux bien être sollicité."] },
  { cle: "notifications", partie: "regler", titre: "Notifications", accroche: "Sois prévenu de ce qui compte, coupe le reste.", image: "/img/tour/notifications.jpg", lien: "/mon-profil#ch-compte",
    points: ["Six familles : mes demandes, le réseau, les offres, le fil, les messages, les annonces.", "Les arrivées qui te préviennent : ta promo, ton domaine ou tout le réseau.", "La liste de tes appareils, et la coupure en un tap. Sur iPhone, installe d’abord l’appli."] },
  { cle: "installer", partie: "regler", titre: "Installer l’appli", accroche: "Le réseau sur ton écran d’accueil, comme une vraie appli.", image: "/img/tour/installer.jpg", lien: "/a-propos#installer",
    points: ["Android : un appui sur « Installer ».", "iPhone : Partager, puis « Sur l’écran d’accueil ».", "Sur ordinateur, la même adresse donne la version grand écran."] },
  { cle: "compte", partie: "regler", titre: "Mon compte", accroche: "Ta session, tes appareils, ton adresse.", image: "/img/tour/compte.jpg", lien: "/mon-profil#ch-compte",
    points: ["Appareil prêté ou partagé ? Décoche « Rester connecté sur cet appareil » à la connexion.", "« Se déconnecter » ne laisse rien de toi sur l’appareil ; « Déconnecter tous mes appareils » s’il est perdu.", "Change ton adresse email ou ton mot de passe quand tu veux ; supprimer ton compte efface tout."] },
];

const pourRole = (role) => (f) => !f.roles || f.roles.includes(role);

// le tour de bienvenue
export const CARTES = FICHES.filter((f) => f.tour);

// les cartes du tour qu'un compte voit : toutes, sauf celles réservées à un rôle qu'il n'a pas
export function cartesPour(role) {
  return CARTES.filter(pourRole(role));
}

// la page : [{ cle, titre, fiches }], même règle de rôle
export function fichesPour(role) {
  return PARTIES.map((p) => ({ ...p, fiches: FICHES.filter((f) => f.partie === p.cle).filter(pourRole(role)) }));
}

// grand écran : les mêmes services, à la souris et au clavier (affichés à la place des gestes, bureau.css)
export const GESTES_BUREAU = [
  { titre: "Clic droit ou « ⋯ »", texte: "sur un message ou une conversation : les options." },
  { titre: "Touche /", texte: "met le curseur dans la recherche de l’écran." },
  { titre: "Échap", texte: "ferme un panneau, une fenêtre ou le lecteur de moments." },
  { titre: "Les flèches", texte: "font défiler les cartes, la roue des promotions et les rangées." },
  { titre: "Le menu de gauche", texte: "se replie sur ses icônes avec le bouton du bas." },
  { titre: "Le bouton ↑", texte: "en bas à droite remonte en haut des longues listes." },
];

export const GESTES = [
  { titre: "Glisser vers la droite", texte: "sur un message : tu y réponds." },
  { titre: "Appui long", texte: "sur un message ou une conversation : les options." },
  { titre: "Tirer vers le bas", texte: "en haut d’une liste : elle se recharge." },
  { titre: "Taper l’onglet déjà ouvert", texte: "remonte en haut ; en haut, recharge." },
  { titre: "Glisser vers le bas", texte: "ferme une feuille ou le lecteur de moments." },
  { titre: "Taper une photo", texte: "l’ouvre en grand ; glisse pour passer à la suivante." },
];

// Les pastilles « Nouveau », par écran. AUCUNE en place depuis le 06/12 : les six
// de l'ouverture du réseau social (publier, moments, questions, evenements,
// groupes, bibliotheque — fin septembre et début octobre) avaient fait leur
// temps ; elles ne s'affichaient plus qu'aux nouveaux inscrits, pour qui tout
// est nouveau. Le mécanisme reste (composant Nouveau.js, styles, colonne
// `decouvertes`) pour une vraie nouveauté à venir : une clé ici, puis
// `<Nouveau cle="…" />` dans un bloc « avec-nouveau » et `decouvrir("…")` sur
// l'élément. ⚠ Avant de s'en resservir : le délai de 30 jours est aujourd'hui
// UN SEUL repère par compte (« depuis: »), déjà dépassé pour les membres actifs —
// le dater par clé, sinon ils ne verraient jamais la nouvelle pastille.
export const PASTILLES = {};

// ---- ce que le compte a déjà vu (une lecture par session, partagée) ----
let etat = null;           // { tour_version, decouvertes, role }
let enCours = null;
const abonnes = new Set();
async function lireEtat() {
  if (etat) return etat;
  if (!enCours) {
    enCours = (async () => {
      const supabase = creerClientNavigateur();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;
      const { data } = await supabase.from("profiles").select("tour_version, decouvertes, role").eq("id", user.id).maybeSingle();
      etat = data ? { tour_version: data.tour_version ?? 0, decouvertes: data.decouvertes ?? [], role: data.role ?? "membre" } : null;
      return etat;
    })().finally(() => { enCours = null; });
  }
  return enCours;
}
function prevenir() { abonnes.forEach((f) => f(etat ? { ...etat } : null)); }

export function useTourEtat(initial = null) {
  const [valeur, setValeur] = useState(() => etat ?? initial);
  useEffect(() => {
    abonnes.add(setValeur);
    let vivant = true;
    lireEtat().then((e) => { if (vivant && e) setValeur({ ...e }); });
    return () => { vivant = false; abonnes.delete(setValeur); };
  }, []);
  return valeur;
}

export async function marquerTourVu() {
  const supabase = creerClientNavigateur();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  etat = { ...(etat ?? { decouvertes: [] }), tour_version: TOUR_VERSION };
  prevenir();
  await supabase.from("profiles").update({ tour_version: TOUR_VERSION }).eq("id", user.id);
}

// Les pastilles s'effacent d'elles-mêmes : dès qu'on se sert de la fonction
// (tap sur l'élément), sur « Compris », et de toute façon 30 jours après la
// première fois qu'on les a vues (jeton « depuis:AAAA-MM-JJ » dans la liste).
export const PASTILLES_JOURS = 30;
export function pastillesExpirees(e) {
  const jeton = e?.decouvertes?.find((d) => d.startsWith("depuis:"));
  if (!jeton) return false;
  return Date.now() - new Date(jeton.slice(7)).getTime() > PASTILLES_JOURS * 86400000;
}
export async function marquerDecouverte(cle) {
  if (etat?.decouvertes?.includes(cle)) return;   // déjà su : rien à écrire
  const supabase = creerClientNavigateur();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const liste = Array.from(new Set([...(etat?.decouvertes ?? []), cle]));
  etat = { ...(etat ?? { tour_version: 0 }), decouvertes: liste };
  prevenir();
  await supabase.from("profiles").update({ decouvertes: liste }).eq("id", user.id);
}
