"use client";

import { useEffect } from "react";
import { creerClientNavigateur } from "@/lib/supabase/client";
import { veiller } from "@/lib/appareil";

// Veille de session, montée dans la mise en page racine (06/12). Deux filets
// pour un appareil qui sert à plusieurs membres (voir lib/appareil.js) :
//  1. le compte présent n'est plus celui que l'appareil a vu la dernière fois
//     (session expirée puis autre membre, lien reçu par email…) : on efface ce
//     que le précédent a laissé ;
//  2. une session courte (« Rester connecté » décoché) arrive à son terme alors
//     que l'onglet est resté ouvert : on la ferme pour de bon. Le middleware la
//     refuse déjà à la navigation suivante, mais lui ne peut pas révoquer la
//     session ni retirer les notifications.
// Lecture locale de la session (aucun appel réseau), au chargement, au retour
// sur l'onglet, puis chaque minute.
export default function VeilleSession() {
  useEffect(() => {
    const supabase = creerClientNavigateur();
    let occupe = false;
    const passer = async () => {
      if (occupe) return;
      occupe = true;
      try { await veiller(supabase); } catch { /* on repassera */ } finally { occupe = false; }
    };
    passer();
    const t = setInterval(passer, 60 * 1000);
    const retour = () => { if (document.visibilityState === "visible") passer(); };
    document.addEventListener("visibilitychange", retour);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", retour); };
  }, []);
  return null;
}
