import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";
import { COOKIE_COURTE, COOKIE_FIN } from "@/lib/sessionCourte";

// Rafraîchit la session Supabase et protège les pages membres :
// sans connexion, tout sauf les pages publiques redirige vers /connexion.
const PUBLIQUES = ["/", "/connexion", "/connexion/lien", "/connexion/lien/retour", "/inscription", "/a-propos", "/conditions", "/bienvenue", "/mot-de-passe/oubli", "/mot-de-passe/nouveau"];

export async function middleware(req) {
  let res = NextResponse.next({ request: req });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return req.cookies.getAll();
        },
        setAll(liste) {
          liste.forEach(({ name, value }) => req.cookies.set(name, value));
          res = NextResponse.next({ request: req });
          liste.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
        },
      },
    }
  );

  // getClaims : vérifie le jeton LOCALEMENT (signature ES256) — pas d'appel
  // réseau vers Supabase à chaque navigation. Sur mobile hésitant, l'ancien
  // getUser() expirait parfois et éjectait des membres pourtant connectés.
  let connecte = false;
  let aal = null;
  let utilisateurId = null;
  let sessionId = null;
  try {
    const { data } = await supabase.auth.getClaims();
    connecte = Boolean(data?.claims);
    aal = data?.claims?.aal ?? null;      // "aal1" ou "aal2" — gratuit, dans le jeton
    utilisateurId = data?.claims?.sub ?? null;
    sessionId = data?.claims?.session_id ?? null;
  } catch {
    // vérification impossible (réseau) : on laisse passer — la RLS de la
    // base reste le vrai gardien des données, le middleware n'est que l'UX.
    connecte = true;
  }

  // Session COURTE (« Rester connecté sur cet appareil » décoché à la connexion,
  // 06/12 — voir lib/sessionCourte.js). L'écran de connexion a posé deux repères :
  // l'identifiant de la session, et son heure limite dans un cookie qui disparaît
  // à la fermeture du navigateur. Repère de CETTE session + heure absente ou
  // dépassée = terminée : on retire ses cookies et on la traite comme absente.
  // Tout est lu dans les cookies et le jeton : aucun appel réseau (même choix
  // que getClaims ci-dessus). Sans repère — tous les membres connectés avant, et
  // tous ceux qui laissent la case cochée — rien ne change. Vérification
  // impossible (catch ci-dessus) : sessionId reste vide, on laisse passer.
  let purger = null;
  const courte = req.cookies.get(COOKIE_COURTE)?.value;
  if (connecte && courte && sessionId && courte === sessionId) {
    if (Number(req.cookies.get(COOKIE_FIN)?.value) > Date.now()) {
      // en cours : le repère est reposé par le serveur, pour durer autant que les
      // cookies de session (Safari limite à 7 jours ceux qu'écrit le navigateur ;
      // repère perdu, la session courte redeviendrait une session ordinaire)
      res.cookies.set(COOKIE_COURTE, courte, { path: "/", maxAge: 400 * 24 * 3600, sameSite: "lax", secure: req.nextUrl.protocol === "https:" });
    } else {
      connecte = false;
      const noms = req.cookies.getAll().map((c) => c.name)
        .filter((n) => n.startsWith("sb-") || n === COOKIE_COURTE || n === COOKIE_FIN);
      noms.forEach((n) => req.cookies.delete(n));
      purger = (reponse) => { noms.forEach((n) => reponse.cookies.set(n, "", { path: "/", maxAge: 0 })); return reponse; };
      res = purger(NextResponse.next({ request: req }));   // la page (publique) se rend sans session
    }
  }

  // ⚠ Une session « aal1 » est une session VALIDE — mot de passe correct,
  // cookies en règle — mais pour un compte qui a activé la double
  // authentification, ce n'est que la MOITIÉ du parcours : le code n'a
  // jamais été demandé. Sans cette vérification, quitter l'écran du code
  // (bouton « retour », onglet fermé puis rouvert…) sans jamais le saisir
  // suffisait à atterrir sur l'accueil connecté (signalé le 03/08, migration
  // 46). double_auth_active vient de la base (une requête, seulement pour
  // les sessions PAS encore à aal2 — la grande majorité des membres n'a pas
  // activé la protection et n'atteindra jamais aal2, donc ce cas reste
  // fréquent ; échec de la requête = on n'aggrave rien, RLS reste le vrai
  // gardien des données comme au-dessus).
  if (connecte && aal && aal !== "aal2" && utilisateurId) {
    try {
      const { data: profil } = await supabase
        .from("profiles").select("role, double_auth_active")
        .eq("id", utilisateurId).maybeSingle();
      if (profil?.role !== "membre" && profil?.double_auth_active) connecte = false;
    } catch { /* échec de la vérification : on ne bloque pas dessus */ }
  }

  const chemin = req.nextUrl.pathname;
  const publique = PUBLIQUES.includes(chemin);
  if (!connecte && !publique) {
    // les robots d'aperçu (WhatsApp…) peuvent lire les métadonnées d'un
    // profil partagé (vitrine choisie) ; les humains vont à la connexion
    const ua = req.headers.get("user-agent") ?? "";
    const robotApercu = /whatsapp|facebookexternalhit|twitterbot|linkedinbot|telegrambot|slackbot|discordbot|skypeuripreview|pinterestbot/i.test(ua);
    // les robots d'aperçu (WhatsApp…) voient la page telle quelle : ils y lisent les métadonnées et
    // la carte d'image ; profils et offres montrent leur vitrine, publications et événements une carte générique
    if (robotApercu && (chemin.startsWith("/profil/") || /^\/(offres|publication|evenements)\/\d+/.test(chemin))) return res;
    const url = req.nextUrl.clone();
    url.pathname = "/connexion";
    if (purger) { url.search = ""; url.searchParams.set("fin", "1"); }   // l'écran de connexion dit pourquoi
    return purger ? purger(NextResponse.redirect(url)) : NextResponse.redirect(url);
  }

  // L'espace des délégués et des admins N'EXISTE PAS pour un membre sans droits
  // (29/12) : il reçoit la page « introuvable » du site, avec son vrai code 404,
  // exactement comme pour une adresse tapée au hasard — plus d'écran « Espace
  // réservé » qui confirmait l'existence de la page. La réponse est une
  // réécriture vers une adresse qui n'existe pas : la barre d'adresse ne bouge
  // pas. Une lecture du rôle, seulement à l'ouverture de cette adresse ; lecture
  // impossible (réseau) = on laisse passer, la page a le même repli et la RLS
  // reste le vrai gardien. Les cookies de session rafraîchis sont recopiés sur
  // la réponse, sinon un jeton renouvelé pendant cette requête serait perdu.
  if (connecte && utilisateurId && (chemin === "/admin" || chemin.startsWith("/admin/"))) {
    try {
      const { data: profil, error } = await supabase
        .from("profiles").select("role").eq("id", utilisateurId).maybeSingle();
      if (!error && (!profil || profil.role === "membre")) {
        const url = req.nextUrl.clone();
        url.pathname = "/_page-absente";
        url.search = "";
        const absente = NextResponse.rewrite(url, { request: req });
        res.cookies.getAll().forEach((c) => absente.cookies.set(c));
        return absente;
      }
    } catch { /* échec de la lecture : on ne bloque pas dessus */ }
  }
  return res;
}

export const config = {
  // exclut les internes Next, les images, tout fichier statique
  // (robots.txt, sitemap.xml, vérification Google… : chemins avec extension)
  // ET les routes api/ (ex. /api/push, appelée par la base : elle a son propre
  // secret, une redirection vers la connexion la casserait)
  matcher: ["/((?!api/|_next/static|_next/image|img/|.*\\..*).*)"],
};
