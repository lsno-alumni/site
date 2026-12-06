// Abonnement de l'appareil aux notifications — logique partagée entre le
// réglage de Mon profil et l'invitation de l'accueil.
//
// ⚠ Le navigateur EXIGE une autorisation explicite de l'utilisateur : on ne
// peut pas activer les notifications d'office. On fait donc au plus près :
// auto-abonnement silencieux si l'autorisation existe déjà, sinon un geste.

// Refus EXPLICITE sur cet appareil. Indispensable : désactiver depuis l'appli ne
// révoque pas l'autorisation du navigateur — sans cette mémoire, l'auto-abonnement
// silencieux ci-dessous réactivait tout seul au rechargement suivant.
import { ecartee } from "@/lib/invitations";
import { sessionCourte } from "@/lib/sessionCourte";

const CLE_REFUS = "lsno_push_refuse";
export const refusLocal = () => {
  try { return localStorage.getItem(CLE_REFUS) === "1"; } catch { return false; }
};
// Appareil partagé (06/12) : le refus est celui d'UN membre, pas du téléphone.
// CLE_REFUS reste le repère lu partout (« le membre présent a refusé ») ; cette
// liste retient QUI a refusé, pour remettre le repère d'aplomb quand le compte
// change (accorderRefus) — sinon le refus de l'un privait l'autre de ses
// notifications, puis la réactivation de l'autre effaçait le refus du premier.
const CLE_REFUS_COMPTES = "lsno_push_refus_comptes";
const lireRefusComptes = () => {
  try { const l = JSON.parse(localStorage.getItem(CLE_REFUS_COMPTES) || "null"); return Array.isArray(l) ? l : null; }
  catch { return null; }
};
const noterRefus = (valeur, compte) => {
  try {
    if (valeur) localStorage.setItem(CLE_REFUS, "1"); else localStorage.removeItem(CLE_REFUS);
    if (compte) {
      const l = (lireRefusComptes() ?? []).filter((c) => c !== compte);
      if (valeur) l.push(compte);
      localStorage.setItem(CLE_REFUS_COMPTES, JSON.stringify(l.slice(-20)));
    }
  } catch { /* stockage indisponible */ }
};
// Le compte présent sur l'appareil vient de changer (lib/appareil.js). `premier` :
// l'appareil ne tenait pas encore le repère du dernier compte — un refus déjà
// noté est alors celui du membre qui est là, on le lui attribue.
export function accorderRefus(compte, premier) {
  try {
    const l = lireRefusComptes();
    if (!l) {
      if (!premier) localStorage.removeItem(CLE_REFUS);
      else if (refusLocal()) localStorage.setItem(CLE_REFUS_COMPTES, JSON.stringify([compte]));
      return;
    }
    if (l.includes(compte)) localStorage.setItem(CLE_REFUS, "1"); else localStorage.removeItem(CLE_REFUS);
  } catch { /* stockage indisponible */ }
}

// clé partagée avec l'invitation de l'accueil (et lue par celle de l'installation)
export const CLE_INVITE_ECARTEE = "lsno_invite_notif_ecartee";

// L'invitation « Active tes notifs » va-t-elle s'afficher ? Sert à ne jamais
// empiler deux bandeaux sur l'accueil.
export async function inviteNotifsAttendue() {
  if (!pushDispo() || refusLocal() || sessionCourte()) return false;
  if (ecartee(CLE_INVITE_ECARTEE)) return false;
  if (Notification.permission !== "default") return false;   // déjà accordée ou refusée
  return (await abonnementLocal()) === null;
}

export const pushDispo = () =>
  typeof window !== "undefined" &&
  "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

const b64ToU8 = (base64) => {
  const p = "=".repeat((4 - (base64.length % 4)) % 4);
  const s = (base64 + p).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
};

// abonnement déjà en place sur cet appareil ?
export async function abonnementLocal() {
  if (!pushDispo()) return null;
  try {
    const sw = await navigator.serviceWorker.getRegistration("/sw.js");
    return (await sw?.pushManager.getSubscription()) ?? null;
  } catch {
    return null;
  }
}

// enregistre l'appareil (demande l'autorisation si besoin)
export async function abonner(supabase, profilId, { silencieux = false } = {}) {
  if (!pushDispo()) throw new Error("non pris en charge");
  // l'utilisateur a désactivé ici : on ne le contredit jamais en silence
  if (silencieux && refusLocal()) return false;
  // session courte (« Rester connecté » décoché : l'appareil n'est pas le sien) :
  // on n'y installe pas ses notifications d'office — elles continueraient d'y
  // arriver après la fin de la session. Le geste volontaire (Mon profil) reste possible.
  if (silencieux && sessionCourte()) return false;
  if (Notification.permission !== "granted") {
    if (silencieux) return false;             // on ne demande rien sans geste
    const p = await Notification.requestPermission();
    if (p !== "granted") throw new Error("autorisation refusée");
  }
  if (!silencieux) noterRefus(false, profilId);   // geste volontaire : on oublie le refus
  const sw = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  const abo = await sw.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: b64ToU8(process.env.NEXT_PUBLIC_VAPID_PUBLIC),
  });
  const j = abo.toJSON();
  const { error } = await supabase.from("push_abonnements").upsert({
    profil: profilId,
    endpoint: j.endpoint,
    p256dh: j.keys.p256dh,
    auth: j.keys.auth,
    appareil: navigator.userAgent.slice(0, 120),
  }, { onConflict: "endpoint" });
  if (error) throw error;
  return true;
}

export async function desabonner(supabase) {
  let compte = null;
  try { compte = (await supabase.auth.getSession()).data.session?.user?.id ?? null; } catch { /* rien */ }
  noterRefus(true, compte);   // mémorise le choix, sinon il serait réactivé au rechargement
  const abo = await abonnementLocal();
  if (abo) {
    await supabase.from("push_abonnements").delete().eq("endpoint", abo.endpoint);
    await abo.unsubscribe();
  }
}
