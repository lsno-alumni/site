"use client";

import { useEffect } from "react";
import { creerClientNavigateur } from "@/lib/supabase/client";
import { RPC, occasionLe, poserDecor } from "@/lib/occasions";

// Décor d'occasion : l'interrupteur des administrateurs (voir lib/occasions.js).
// Le script du layout a déjà posé le décor d'après la date ; ici on demande à la
// base s'il est toujours permis, au chargement puis au retour sur l'onglet (au
// plus une fois toutes les dix minutes). Hors période : aucun appel réseau.
// Sans réponse (hors ligne, fonction absente tant que la migration 87 n'a pas
// tourné) on ne touche à rien : le décor suit la date.
const PAUSE = 10 * 60 * 1000;

export default function VeilleOccasion() {
  useEffect(() => {
    let vuLe = 0;
    const passer = async () => {
      if (!occasionLe()) { document.documentElement.removeAttribute("data-occasion"); return; }
      if (Date.now() - vuLe < PAUSE) return;
      vuLe = Date.now();
      try {
        const { data, error } = await creerClientNavigateur().rpc(RPC);
        if (!error && typeof data === "boolean") poserDecor(data);
      } catch { /* on repassera */ }
    };
    passer();
    const retour = () => { if (document.visibilityState === "visible") passer(); };
    document.addEventListener("visibilitychange", retour);
    return () => document.removeEventListener("visibilitychange", retour);
  }, []);
  return null;
}
