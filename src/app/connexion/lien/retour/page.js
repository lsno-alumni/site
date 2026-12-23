"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Hourglass, LogIn } from "lucide-react";
import { creerClientNavigateur } from "@/lib/supabase/client";
import { compteEtabli } from "@/lib/appareil";
import { noterNavigationComplete } from "@/components/SuiviNavigation";
import Sceau from "@/components/Sceau";

// Atterrissage du lien de connexion. Deux formes de lien arrivent ici.
// L'ancienne porte un `code`, que seul le navigateur qui a demandé le lien peut
// échanger (il en garde la clé) : le client Supabase le fait au chargement. La
// nouvelle porte un `token_hash` (modèle d'email « Magic Link » du service) :
// elle se suffit à elle-même et marche dans n'importe quel navigateur. Ce jeton
// ne sert qu'une fois : on ne l'échange qu'au geste du membre (bouton « Me
// connecter »), pas au chargement, pour qu'un outil qui visite les liens d'un
// email ne le consomme pas.
//
// Une fois la session ouverte, on note la connexion dans le journal, puis on
// entre par une navigation complète pour que le serveur voie la session — et
// exige le code de double authentification si le compte en a une.
//
// ⚠ Un lien qui échoue ne ferme pas la session déjà ouverte sur l'appareil
// (voir CONTRIBUTING, « Pièges connus ») : on attend donc le verdict du client
// (`initialize()`) et, si l'adresse porte encore un paramètre de lien, on
// annonce l'échec au lieu d'entrer avec le compte qui était là.
const PARAMETRES_DE_LIEN = ["code", "error", "error_code", "error_description", "token_hash", "access_token"];
const TYPES_DE_JETON = ["email", "magiclink"];

function lienDansAdresse() {
  const u = new URL(window.location.href);
  const ancre = new URLSearchParams(u.hash.replace(/^#/, ""));
  return PARAMETRES_DE_LIEN.some((k) => u.searchParams.has(k) || ancre.has(k));
}

export default function RetourLien() {
  const supabase = creerClientNavigateur();
  const [etat, setEtat] = useState("attente");   // attente | lien (jeton à échanger) | entre | echec
  const [lien, setLien] = useState(null);         // { jeton, type } du lien, tant qu'il n'a pas servi
  const [perime, setPerime] = useState(false);    // échec d'un lien à jeton : expiré ou déjà utilisé, l'appareil n'y est pour rien
  const [enCours, setEnCours] = useState(false);

  const entrer = async (session) => {
    setEtat("entre");
    await supabase.rpc("noter_connexion_lien").then(() => {}, () => {});   // la note n'empêche jamais d'entrer
    await compteEtabli(supabase, session.user?.id).catch(() => {});   // un autre membre était là avant : l'appareil ne garde rien de lui
    noterNavigationComplete();
    window.location.assign("/");
  };

  useEffect(() => {
    let vivant = true;
    (async () => {
      // le verdict du client sur le lien de l'adresse (échange terminé, réussi ou non)
      const { error } = await supabase.auth.initialize();
      if (!vivant) return;
      const adresse = new URL(window.location.href);
      const jeton = adresse.searchParams.get("token_hash");
      if (jeton) {
        // lien à jeton : rien n'est échangé avant le geste du membre
        const type = adresse.searchParams.get("type");
        if (!TYPES_DE_JETON.includes(type)) { setPerime(true); setEtat("echec"); return; }
        setLien({ jeton, type });
        setEtat("lien");
        return;
      }
      if (error || lienDansAdresse()) { setEtat("echec"); return; }
      const { data: { session } } = await supabase.auth.getSession();
      if (!vivant) return;
      if (!session) { setEtat("echec"); return; }
      await entrer(session);
    })();
    return () => { vivant = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Échange du jeton du lien contre une session. En cas d'échec la session déjà
  // ouverte sur l'appareil reste en place : on annonce l'échec, on n'entre pas.
  const continuer = async () => {
    setEnCours(true);
    const { data, error } = await supabase.auth.verifyOtp({ token_hash: lien.jeton, type: lien.type });
    if (error || !data?.session) { setEnCours(false); setPerime(true); setEtat("echec"); return; }
    await entrer(data.session);
  };

  return (
    <main className="page page-sceau bu-entree">
      <header className="f-tete" style={{ paddingTop: 20 }}>
        <h1 style={{ marginTop: 30 }}>Connexion<br /><em>par lien</em></h1>
      </header>
      <div className="succes" style={{ paddingTop: 30 }}>
        {etat === "echec" ? (
          <>
            <div className="coche" aria-hidden><Hourglass size={30} strokeWidth={2} /></div>
            <h2>Ce lien ne fonctionne plus</h2>
            {perime ? (
              <p>Il a expiré ou a déjà servi. Demandes-en un nouveau : ça prend dix secondes.</p>
            ) : (
              <p>Il a expiré, a déjà servi, ou a été ouvert sur un autre appareil que celui où tu l&apos;as demandé. Demandes-en un nouveau : ça prend dix secondes.</p>
            )}
            <Link href="/connexion/lien" className="btn btn-or" style={{ marginTop: 20 }}>Recevoir un nouveau lien</Link>
            <Link href="/connexion" className="btn btn-nu" style={{ marginTop: 10 }}>Me connecter avec mon mot de passe</Link>
          </>
        ) : etat === "lien" ? (
          <>
            <div className="coche" aria-hidden><LogIn size={30} strokeWidth={2} /></div>
            <h2>Ton lien est prêt</h2>
            <p>Tu arrives par le lien reçu par email. Continue pour ouvrir ta session.</p>
            <button type="button" className="btn btn-or" onClick={continuer} disabled={enCours}
              style={{ marginTop: 20, opacity: enCours ? 0.6 : 1 }}>
              {enCours ? "Un instant…" : "Me connecter"}
            </button>
          </>
        ) : (
          <>
            <div className="coche" aria-hidden><LogIn size={30} strokeWidth={2} /></div>
            <h2>{etat === "entre" ? "C'est bon, tu entres…" : "Un instant…"}</h2>
            <p>{etat === "entre" ? "Ta session est ouverte." : "On ouvre ta session."}</p>
          </>
        )}
      </div>
      <Sceau />
    </main>
  );
}
