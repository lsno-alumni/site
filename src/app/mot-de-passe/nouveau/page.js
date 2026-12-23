"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Hourglass, KeyRound } from "lucide-react";
import { createClient } from "@supabase/supabase-js";
import { creerClientNavigateur } from "@/lib/supabase/client";
import ChampMotDePasse from "@/components/ChampMotDePasse";
import RetourDynamique from "@/components/RetourDynamique";
import Sceau from "@/components/Sceau";

// Page d'atterrissage du lien de récupération (et du changement volontaire :
// accessible aussi connecté). Le client Supabase échange automatiquement le
// code présent dans l'URL contre une session, puis on met à jour le mot de passe.
//
// ⚠ Le mot de passe s'écrit sur le compte de la SESSION EN COURS. Or un lien qui
// échoue ne ferme pas la session déjà ouverte sur l'appareil : lien expiré ou déjà
// utilisé, ou ouvert dans un autre navigateur que celui de la demande (le client
// ignore alors le code sans rien dire). Sans garde, la page changeait donc le mot
// de passe du compte connecté à la place de celui du lien — arrivé le 23/12/2026.
// D'où trois règles : (1) on attend le verdict du client (`initialize()`) au lieu
// de guetter « une session » ; (2) si l'adresse porte encore un paramètre de lien
// après ce verdict, le lien n'a pas été échangé (réussi, le client retire le code
// de l'adresse) : on refuse, quelle que soit la session présente ; (3) le compte
// concerné est écrit au-dessus du formulaire et revérifié à l'enregistrement.
//
// Deux formes de lien arrivent ici. L'ancienne porte un `code`, que seul le
// navigateur qui a demandé le lien peut échanger (il en garde la clé). La
// nouvelle porte un `token_hash` (modèle d'email « Reset Password » du service) :
// elle se suffit à elle-même et marche dans n'importe quel navigateur, donc
// aussi pour un lien envoyé au membre depuis l'administration. Ce jeton ne sert
// qu'une fois : on ne l'échange qu'au geste du membre (bouton « Continuer »), pas
// au chargement, pour qu'un outil qui visite les liens d'un email ne le consomme pas.
//
// Le lien à jeton donne accès au FORMULAIRE, pas au site : l'échange se fait dans
// un client à part, qui garde sa session en mémoire et ne touche ni aux cookies ni
// à la session du navigateur. Tant que le nouveau mot de passe n'est pas enregistré,
// rien ne bouge : le membre reste connecté à son compte d'avant, ou déconnecté s'il
// l'était. C'est seulement après l'enregistrement que le navigateur prend la session
// du compte du lien. Si la page est quittée avant, la session du lien est fermée.
//
// Changement volontaire (membre connecté par son mot de passe) : le mot de passe
// actuel est demandé et envoyé avec le nouveau ; c'est le service qui le vérifie
// (réglage « Require current password when updating »). Une session ouverte par
// un lien reçu par email en est dispensée, par le service comme ici.
// Le client à part du lien à jeton : rien n'est gardé hors de la mémoire de la page.
function creerClientDuLien() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "lsno-lien-mot-de-passe" },
  });
}

const PARAMETRES_DE_LIEN = ["code", "error", "error_code", "error_description", "token_hash", "access_token"];

function lienDansAdresse() {
  const u = new URL(window.location.href);
  const ancre = new URLSearchParams(u.hash.replace(/^#/, ""));
  return PARAMETRES_DE_LIEN.some((k) => u.searchParams.has(k) || ancre.has(k));
}

// Les origines de session que le service dispense du mot de passe actuel
// (supabase/auth : AuthenticationMethod.IsRecovery), lues dans le jeton de session.
const ORIGINES_PAR_LIEN = ["otp", "magiclink", "recovery"];

function ouverteParLien(session) {
  try {
    const charge = JSON.parse(atob(session.access_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return (charge.amr || []).some((a) => ORIGINES_PAR_LIEN.includes(a?.method ?? a));
  } catch {
    return false;
  }
}

export default function NouveauMotDePasse() {
  const routeur = useRouter();
  const supabase = creerClientNavigateur();
  const [etat, setEtat] = useState("verif");    // verif | lien (jeton à échanger) | pret | refuse (lien non échangé) | absent (ni lien ni session)
  const [compte, setCompte] = useState(null);   // { id, email } du compte dont on change le mot de passe
  const [jeton, setJeton] = useState("");       // le `token_hash` du lien, tant qu'il n'a pas servi
  const [perime, setPerime] = useState(false);  // refus d'un lien à jeton : expiré ou déjà utilisé, le navigateur n'y est pour rien
  const [ancienRequis, setAncienRequis] = useState(false);
  const [ancien, setAncien] = useState("");
  const [mdp, setMdp] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [erreur, setErreur] = useState("");
  const [fini, setFini] = useState(false);
  const [aConnecter, setAConnecter] = useState(false);   // mot de passe changé, mais la session n'a pas pu être ouverte ici
  const clientDuLien = useRef(null);   // client à part, tant que le mot de passe du lien n'est pas enregistré
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    let vivant = true;
    (async () => {
      // le verdict du client sur le lien de l'adresse (échange terminé, réussi ou non)
      const { error } = await supabase.auth.initialize();
      if (!vivant) return;
      const adresse = new URL(window.location.href);
      const jetonDuLien = adresse.searchParams.get("token_hash");
      if (jetonDuLien) {
        // lien à jeton : rien n'est échangé avant le geste du membre
        if (adresse.searchParams.get("type") !== "recovery") { setPerime(true); setEtat("refuse"); return; }
        setJeton(jetonDuLien);
        setEtat("lien");
        return;
      }
      if (error || lienDansAdresse()) { setEtat("refuse"); return; }
      const { data: { session } } = await supabase.auth.getSession();
      if (!vivant) return;
      if (!session?.user) { setEtat("absent"); return; }
      setCompte({ id: session.user.id, email: session.user.email });
      setAncienRequis(!ouverteParLien(session));
      setEtat("pret");
    })();
    return () => {
      vivant = false;
      // page quittée sans enregistrer : la session du lien, restée en mémoire, est fermée (elle seule)
      const duLien = clientDuLien.current;
      clientDuLien.current = null;
      if (duLien) duLien.auth.signOut({ scope: "local" }).catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Échange du jeton du lien, dans le client à part : la session du compte du lien
  // reste en mémoire, celle du navigateur n'est pas touchée. Le jeton reste dans
  // l'adresse : si la page est rechargée, il a déjà servi et le lien est annoncé périmé.
  const continuer = async () => {
    setEnCours(true);
    const duLien = creerClientDuLien();
    const { data, error } = await duLien.auth.verifyOtp({ token_hash: jeton, type: "recovery" });
    setEnCours(false);
    const membre = data?.session?.user;
    if (error || !membre) { setPerime(true); setEtat("refuse"); return; }
    clientDuLien.current = duLien;
    setCompte({ id: membre.id, email: membre.email });
    setAncienRequis(false);
    setEtat("pret");
  };

  const valider = async (e) => {
    e.preventDefault();
    if (mdp.length < 8 || !/[A-Z]/.test(mdp) || !/\d/.test(mdp)) {
      setErreur("Le mot de passe doit faire au moins 8 caractères et contenir une majuscule et un chiffre.");
      return;
    }
    if (mdp !== confirmation) { setErreur("Les deux saisies ne correspondent pas."); return; }
    setEnCours(true);
    setErreur("");
    const duLien = clientDuLien.current;
    let error = null;
    if (duLien) {
      // arrivée par un lien à jeton : on écrit avec la session du lien, gardée en mémoire
      ({ error } = await duLien.auth.updateUser({ password: mdp }));
    } else {
      // la session a pu changer entre-temps (autre onglet) : on n'écrit que sur le compte annoncé
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || user.id !== compte?.id) { setEnCours(false); setEtat("refuse"); return; }
      ({ error } = await supabase.auth.updateUser(
        ancienRequis ? { password: mdp, current_password: ancien } : { password: mdp },
      ));
    }
    setEnCours(false);
    if (error) {
      // le service a le dernier mot sur le mot de passe actuel : il le réclame, ou refuse celui donné
      if ((error.code || "").startsWith("current_password")) {
        setErreur(ancienRequis ? "Le mot de passe actuel n'est pas le bon." : "Indique aussi ton mot de passe actuel.");
        setAncienRequis(true);
        return;
      }
      setErreur("Changement impossible : " + error.message);
      return;
    }
    if (duLien) {
      // le mot de passe est enregistré : le navigateur prend maintenant la session du compte du lien
      const { data: { session } } = await duLien.auth.getSession();
      const { error: refus } = session
        ? await supabase.auth.setSession({ access_token: session.access_token, refresh_token: session.refresh_token })
        : { error: true };
      clientDuLien.current = null;   // adoptée par le navigateur, ou à rouvrir par une connexion : on ne la ferme pas
      if (refus) { setAConnecter(true); setFini(true); return; }
    }
    setFini(true);
    setTimeout(() => { routeur.push("/annuaire"); routeur.refresh(); }, 1800);
  };

  return (
    <main className="page page-sceau bu-entree">
      <header className="f-tete" style={{ paddingTop: 20 }}>
        <RetourDynamique secours="/connexion" libelle="Retour" />
        <h1>Nouveau<br /><em>mot de passe</em></h1>
        <p>Au moins 8 caractères, avec une majuscule et un chiffre.</p>
      </header>

      {fini && aConnecter ? (
        <div className="succes">
          <div className="coche" aria-hidden>✓</div>
          <h2>Mot de passe changé</h2>
          <p>Connecte-toi maintenant avec ton nouveau mot de passe.</p>
          <Link href="/connexion" className="btn btn-or" style={{ marginTop: 20 }}>Me connecter</Link>
        </div>
      ) : fini ? (
        <div className="succes">
          <div className="coche" aria-hidden>✓</div>
          <h2>Mot de passe changé</h2>
          <p>Tu es connecté·e — redirection vers l&apos;annuaire…</p>
        </div>
      ) : etat === "verif" ? (
        <div className="succes">
          <p style={{ paddingTop: 20 }}>Vérification du lien…</p>
        </div>
      ) : etat === "lien" ? (
        <div className="succes">
          <div className="coche" aria-hidden><KeyRound size={30} strokeWidth={2} /></div>
          <h2>Ton lien est prêt</h2>
          <p>Tu arrives par le lien reçu par email. Continue pour choisir ton nouveau mot de passe.</p>
          <button type="button" className="btn btn-or" onClick={continuer} disabled={enCours}
            style={{ marginTop: 20, opacity: enCours ? 0.6 : 1 }}>
            {enCours ? "Vérification…" : "Continuer"}
          </button>
        </div>
      ) : etat === "refuse" && perime ? (
        <div className="succes" role="alert">
          <div className="coche" aria-hidden><Hourglass size={30} strokeWidth={2} /></div>
          <h2>Ce lien ne fonctionne plus</h2>
          <p>Il a expiré ou a déjà servi. Aucun mot de passe n&apos;a été changé.</p>
          <Link href="/mot-de-passe/oubli" className="btn btn-or" style={{ marginTop: 20 }}>Recevoir un nouveau lien</Link>
        </div>
      ) : etat === "refuse" ? (
        <div className="succes" role="alert">
          <div className="coche" aria-hidden><Hourglass size={30} strokeWidth={2} /></div>
          <h2>Ce lien ne fonctionne pas ici</h2>
          <p>Il a expiré, a déjà servi, ou a été ouvert dans un autre navigateur que celui où tu l&apos;as demandé. Aucun mot de passe n&apos;a été changé.</p>
          <p style={{ marginTop: 10, fontSize: 12.5 }}>Demande un nouveau lien, puis ouvre-le dans le même navigateur.</p>
          <Link href="/mot-de-passe/oubli" className="btn btn-or" style={{ marginTop: 20 }}>Recevoir un nouveau lien</Link>
        </div>
      ) : etat === "absent" ? (
        <div className="succes">
          <p style={{ paddingTop: 20 }}>
            Pour choisir un nouveau mot de passe, passe par le lien reçu par email :{" "}
            <Link href="/mot-de-passe/oubli" style={{ color: "var(--bleu-texte)", textDecoration: "underline" }}>
              demande un lien
            </Link>.
          </p>
        </div>
      ) : (
        <form className="f-corps" onSubmit={valider} style={{ paddingTop: 26 }}>
          <p style={{ fontSize: 13, lineHeight: 1.5, color: "var(--texte-2)" }}>
            Compte concerné : <b style={{ color: "var(--texte)", overflowWrap: "anywhere" }}>{compte?.email}</b>
          </p>
          {ancienRequis && (
            <>
              <ChampMotDePasse id="ancien" label="Mot de passe actuel" valeur={ancien}
                onChange={(e) => setAncien(e.target.value)} autoComplete="current-password" />
              <p style={{ fontSize: 13, marginTop: -10 }}>
                <Link href="/mot-de-passe/oubli" style={{ color: "var(--brume)", textDecoration: "underline", textUnderlineOffset: 3 }}>
                  Je ne m&apos;en souviens plus
                </Link>
              </p>
            </>
          )}
          <ChampMotDePasse id="mdp" label="Nouveau mot de passe" valeur={mdp}
            onChange={(e) => setMdp(e.target.value)} autoComplete="new-password" />
          <ChampMotDePasse id="conf" label="Confirme-le" valeur={confirmation}
            onChange={(e) => setConfirmation(e.target.value)} autoComplete="new-password" />
          {erreur && (
            <p role="alert" style={{ color: "var(--rouge)", fontSize: 13, lineHeight: 1.5 }}>{erreur}</p>
          )}
          <button type="submit" className="btn btn-or btn-bloc" disabled={enCours}
            style={{ opacity: enCours ? 0.6 : 1 }}>
            {enCours ? "Enregistrement…" : "Changer le mot de passe"}
          </button>
        </form>
      )}
      <Sceau />
    </main>
  );
}
