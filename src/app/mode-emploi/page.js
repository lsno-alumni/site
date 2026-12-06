import { redirect } from "next/navigation";
import TabBar from "@/components/TabBar";
import { utilisateurCourant } from "@/lib/api";
import ModeEmploi from "./ModeEmploi";

export const metadata = { title: "Mode d'emploi — LSNO Amicale" };
export const dynamic = "force-dynamic";

// Ce qu'on peut faire dans le réseau, et comment s'en servir. Réservé aux membres.
// (Page « Nouveautés » jusqu'au 06/12 ; l'ancienne adresse /nouveautes y renvoie, voir next.config.mjs.)
export default async function PageModeEmploi() {
  const moi = await utilisateurCourant();
  if (!moi || moi.statut_compte !== "valide") redirect("/connexion");
  return (
    <main className="page avec-tabbar bu-nouveautes">
      <ModeEmploi />
      <TabBar actif="Fil" />
    </main>
  );
}
