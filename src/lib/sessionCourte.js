// « Rester connecté sur cet appareil » décoché à la connexion = session COURTE :
// elle se ferme avec le navigateur, et au plus tard douze heures après (téléphone
// prêté, ordinateur partagé). Deux repères, posés par l'écran de connexion :
//  - lsno_courte      = identifiant de la session concernée (durable) ;
//  - lsno_courte_fin  = heure limite, en cookie « de session » : il disparaît
//                       quand le navigateur se ferme.
// Session marquée + repère de fin absent ou dépassé = terminée : le middleware
// la refuse (aucun appel réseau, comme le reste de son contrôle) et la veille
// du navigateur (VeilleSession) la ferme pour de bon.
//
// Le repère porte l'identifiant de SESSION, pas seulement « courte » : une
// connexion faite ensuite par un autre chemin (lien reçu par email, nouveau mot
// de passe, autre membre) ouvre une autre session, que l'ancien repère ne
// concerne pas. Sans repère du tout (tous les membres connectés avant le
// 06/12), rien ne change : on reste connecté comme avant.
//
// Ce fichier est aussi lu par le middleware : aucun import, et rien qui touche
// `document` en dehors des fonctions.
export const COOKIE_COURTE = "lsno_courte";
export const COOKIE_FIN = "lsno_courte_fin";
export const DUREE_COURTE_MS = 12 * 60 * 60 * 1000;
const DUREE_REPERE_S = 400 * 24 * 3600;   // aussi longtemps que les cookies de session eux-mêmes

const lire = (nom) => {
  if (typeof document === "undefined") return null;
  const c = document.cookie.split("; ").find((x) => x.startsWith(nom + "="));
  return c ? decodeURIComponent(c.slice(nom.length + 1)) : null;
};
const poser = (nom, valeur, dureeS) => {
  const sur = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${nom}=${encodeURIComponent(valeur)}; path=/; SameSite=Lax${sur}${dureeS === undefined ? "" : `; max-age=${dureeS}`}`;
};

// identifiant de session, lu dans le jeton d'accès (charge utile, non vérifiée :
// c'est notre propre jeton, et le serveur, lui, vérifie la signature)
export function idSession(jeton) {
  try {
    const p = jeton.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(p + "=".repeat((4 - (p.length % 4)) % 4))).session_id ?? null;
  } catch { return null; }
}

// une session courte est-elle en cours sur cet appareil ? (repère présent)
export const sessionCourte = () => Boolean(lire(COOKIE_COURTE));

// case décochée : la session qui vient de s'ouvrir est courte
export function marquerCourte(sid) {
  if (!sid) return;   // identifiant illisible : on ne marque rien (comportement d'avant)
  poser(COOKIE_COURTE, sid, DUREE_REPERE_S);
  poser(COOKIE_FIN, String(Date.now() + DUREE_COURTE_MS));
}

// la session a changé d'identifiant en cours de route (par prudence, après le
// code de double authentification) : le repère la suit, l'heure limite ne bouge pas
export function suivreCourte(sid) {
  if (sid && sessionCourte() && lire(COOKIE_COURTE) !== sid) poser(COOKIE_COURTE, sid, DUREE_REPERE_S);
}

export function oublierCourte() {
  poser(COOKIE_COURTE, "", 0);
  poser(COOKIE_FIN, "", 0);
}

// où en est la session `sid` ? « libre » (pas de repère), « autre » (le repère
// vise une session qui n'est plus celle-ci), « encours », « finie »
export function etatCourte(sid) {
  const marque = lire(COOKIE_COURTE);
  if (!marque) return "libre";
  if (!sid || marque !== sid) return "autre";
  return Number(lire(COOKIE_FIN)) > Date.now() ? "encours" : "finie";
}
