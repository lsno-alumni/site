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
// « Fermer le navigateur » ne suffit pas sur téléphone (signalé le 06/12 au soir :
// dans l'appli installée, fermer l'appli puis la rouvrir laissait connecté).
// L'appli installée tourne dans le navigateur du téléphone, qui, lui, ne se
// ferme jamais vraiment : le cookie de session survit. D'où un troisième repère,
// dans sessionStorage — propre à la FENÊTRE, il disparaît avec elle :
//  - lsno_courte_ici  = identifiant de la session, posé dans la fenêtre où l'on
//                       s'est connecté.
// Une fenêtre qui s'ouvre avec une session courte en cours mais sans ce repère
// est une NOUVELLE fenêtre (appli relancée, onglet rouvert) : la session est
// terminée. Sauf, dans un navigateur, si un autre onglet encore ouvert la tient
// (il répond sur un canal entre onglets). C'est SCRIPT_COURTE, exécuté avant le
// premier rendu : il retire l'heure limite et recharge, le middleware fait le reste.
//
// Ce fichier est aussi lu par le middleware : aucun import, et rien qui touche
// `document` en dehors des fonctions.
export const COOKIE_COURTE = "lsno_courte";
export const COOKIE_FIN = "lsno_courte_fin";
const CLE_ICI = "lsno_courte_ici";   // sessionStorage : cette fenêtre tient la session courte
const CANAL = "lsno-courte";         // entre onglets : « quelqu'un tient-il cette session ? »
const ici = (sid) => { try { if (sid) sessionStorage.setItem(CLE_ICI, sid); else sessionStorage.removeItem(CLE_ICI); } catch { /* stockage indisponible : restent le cookie de session et les 12 heures */ } };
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
  ici(sid);
}

// la session a changé d'identifiant en cours de route (par prudence, après le
// code de double authentification) : le repère la suit, l'heure limite ne bouge pas
export function suivreCourte(sid) {
  if (sid && sessionCourte() && lire(COOKIE_COURTE) !== sid) { poser(COOKIE_COURTE, sid, DUREE_REPERE_S); ici(sid); }
}

export function oublierCourte() {
  poser(COOKIE_COURTE, "", 0);
  poser(COOKIE_FIN, "", 0);
  ici(null);
}

// où en est la session `sid` ? « libre » (pas de repère), « autre » (le repère
// vise une session qui n'est plus celle-ci), « encours », « finie »
export function etatCourte(sid) {
  const marque = lire(COOKIE_COURTE);
  if (!marque) return "libre";
  if (!sid || marque !== sid) return "autre";
  return Number(lire(COOKIE_FIN)) > Date.now() ? "encours" : "finie";
}

// Script exécuté avant le premier rendu (layout.js), autonome et sans import,
// comme SCRIPT_INITIAL du thème. Il ne fait rien sans session courte en cours
// (les deux cookies présents) : aucun effet pour les sessions ordinaires.
//  - la fenêtre porte le repère de cette session : elle répondra aux autres onglets ;
//  - sinon, appli installée (une seule fenêtre) : la session est terminée ;
//  - sinon, navigateur : on demande aux autres onglets, page masquée 300 ms au
//    plus ; une réponse et cette fenêtre adopte la session, sinon elle est terminée.
// « Terminée » = on retire l'heure limite et on recharge : le middleware retire
// alors les cookies de session et renvoie à la connexion. L'heure limite retirée,
// le script ne refait rien : pas de boucle de rechargement possible.
export const SCRIPT_COURTE = '(function(){try{'
  + 'var c="; "+document.cookie;'
  + 'function v(n){var p=c.split("; "+n+"=");return p.length>1?p[1].split(";")[0]:""}'
  + 'var s=v("' + COOKIE_COURTE + '");if(!s||!v("' + COOKIE_FIN + '"))return;'
  + 'var K="' + CLE_ICI + '",canal=null;try{canal=new BroadcastChannel("' + CANAL + '")}catch(e){}'
  + 'function repondre(){if(canal)canal.onmessage=function(m){if(m.data==="qui:"+s&&sessionStorage.getItem(K)===s)canal.postMessage("ici:"+s)}}'
  + 'if(sessionStorage.getItem(K)===s){repondre();return}'
  + 'function finir(){document.cookie="' + COOKIE_FIN + '=; path=/; max-age=0";location.replace(location.href)}'
  + 'var appli=window.matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;'
  + 'if(appli||!canal){finir();return}'
  + 'var h=document.documentElement;h.style.visibility="hidden";'
  + 'var t=setTimeout(finir,300);'
  + 'canal.onmessage=function(m){if(m.data==="ici:"+s){clearTimeout(t);sessionStorage.setItem(K,s);h.style.visibility="";repondre()}};'
  + 'canal.postMessage("qui:"+s);'
  + '}catch(e){}})();';
