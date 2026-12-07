import Link from "next/link";
import { Hourglass, ArrowRight } from "lucide-react";
import ChoixTheme from "@/components/ChoixTheme";
import TabBar from "@/components/TabBar";
import { RestaurerDefilement } from "@/components/SuiviNavigation";
import RafraichirPage from "@/components/RafraichirPage";
import InviteNotifications from "@/components/InviteNotifications";
import { InviteInstallation } from "@/components/InstallerAppli";
import Avatar from "@/components/Avatar";
import Salutation from "@/components/Salutation";
import Reveal from "@/components/Reveal";
import TexteReplie from "@/components/TexteReplie";
import ApercuMoments from "@/app/ApercuMoments";
import ProchainsEvenements from "@/app/ProchainsEvenements";
import LanceurTour from "@/components/LanceurTour";
import IconeDomaine from "@/components/IconeDomaine";
import Roue3D from "@/components/Roue3D";
import NuagePays from "@/components/NuagePays";
import Eventail from "@/components/Eventail";
import { RubanOccasion, MotOccasion, CarteOccasion, VisuelOccasion } from "@/components/DecorOccasion";
import { DOMAINES, nomDomaine, tauxCompletion } from "@/lib/donnees";

const TYPES_OFFRE = {
  stage: "Stage", emploi: "Emploi", bourse: "Bourse",
  cooptation: "Cooptation", concours: "Concours", autre: "Autre",
};

export default function AccueilMembre({ moi, donnees }) {
  const { nouveaux, offres, conseil, demandesEnAttente, parPromo, parPays, parDomaine } = donnees;
  const promos = Object.entries(parPromo ?? {})
    .map(([num, n]) => [Number(num), n])
    .filter(([, n]) => n > 0)
    .sort((a, b) => a[0] - b[0]);
  // aperçu compact des domaines représentés (la roue plus haut sert déjà à
  // les PARCOURIR un par un — ceci ne donne qu'un chiffre en un coup d'œil).
  // Tous s'affichent, aucun plafond — comme le nuage de pays.
  const domainesTries = Object.entries(parDomaine ?? {})
    .filter(([cle, n]) => cle !== "autre" && n > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

  // complétion : même fonction que Mon profil (source de vérité unique)
  const completion = tauxCompletion(moi);

  return (
    <main className="page avec-tabbar bu-accueil-membre">
    <RafraichirPage>
      <header className="am-tete">
        <RubanOccasion />   {/* décor d'occasion : invisible hors période (lib/occasions.js) */}
        <div className="am-haut">
          <div className="a-marque">
            <img className="sceau" src="/img/logo.jpg" alt="Blason du LSNO" /> LSNO Amicale
          </div>
          <ChoixTheme />
        </div>
        <VisuelOccasion />
        <MotOccasion />
        <h1><Salutation prenom={moi.prenom} /></h1>
        <p className="am-sous">Que peut le réseau pour toi aujourd&apos;hui ?</p>

        {demandesEnAttente > 0 && (
          <Link href="/admin" className="am-alerte">
            <Hourglass size={15} strokeWidth={2} aria-hidden />
            {demandesEnAttente} demande{demandesEnAttente > 1 ? "s" : ""} attend{demandesEnAttente > 1 ? "ent" : ""} ta validation
            <ArrowRight size={14} aria-hidden style={{ marginLeft: "auto" }} />
          </Link>
        )}
        <div className="am-liens">
          <Link href="/mode-emploi" className="am-lien">Mode d&apos;emploi</Link>
          <Link href="/a-propos" className="am-lien">À propos du réseau</Link>
          <span className="am-lien-nouveau"><Link href="/bibliotheque" className="am-lien">Annales et sujets</Link></span>
          {["delegue", "admin"].includes(moi.role) && <Link href="/admin" className="am-lien">Validation{demandesEnAttente > 0 ? ` · ${demandesEnAttente}` : ""}</Link>}
        </div>
        {completion < 100 && (
          <Link href="/mon-profil" className="am-rappel" style={{ "--c": completion }}>   {/* --c : la jauge du grand écran */}
            Ton profil est à {completion} % — le compléter
          </Link>
        )}
      </header>
      <CarteOccasion />

      {/* grand écran : ces blocs forment la colonne de droite (sur mobile, un simple conteneur sans style) */}
      <div className="bu-cote">
        <InviteNotifications profilId={moi.id} />
        <InviteInstallation />

        <ApercuMoments moiId={moi.id} />
        <ProchainsEvenements />
      </div>
      <LanceurTour />

      {nouveaux.length > 0 && (
        <Reveal>
        <section className="a-section">
          <h2 className="a-titre">Ils viennent d&apos;arriver</h2>
          <p className="a-sous"><span className="bu-tel">Touche une carte pour voir le profil.</span><span className="bu">Clique sur une carte pour voir le profil.</span></p>
          <Eventail membres={nouveaux} />
        </section>
        </Reveal>
      )}

      {offres.length > 0 && (
        <Reveal>
        {donnees.questions?.length > 0 && (
          <section className="a-section">
            <h2 className="a-titre" style={{ marginBottom: 6 }}>Ils attendent une réponse</h2>
            <p className="am-sous-titre">Des cadets posent leurs questions aux anciens. Tu es passé par là ?</p>
            <div className="am-offres">
              {donnees.questions.map((q) => (
                <Link key={q.id} href={`/questions/${q.id}`} className="am-offre am-question">
                  <span className="qa-theme">{q.theme ?? "Question"}</span>
                  <span className="am-offre-titre">{q.titre}</span>
                  <span className="am-question-repondre">Répondre <ArrowRight size={12} aria-hidden /></span>
                </Link>
              ))}
            </div>
            <Link href="/questions?filtre=sans_reponse" className="am-tout">Toutes les questions <ArrowRight size={13} aria-hidden /></Link>
          </section>
        )}

        <section className="a-section">
          <h2 className="a-titre" style={{ marginBottom: 12 }}>Dernières opportunités</h2>
          <div className="am-offres">
            {offres.map((o) => (
              <Link key={o.id} href={`/offres#o-${o.id}`} className="am-offre">
                <span className="meta doree" style={{ flexShrink: 0 }}>{TYPES_OFFRE[o.type]}</span>
                <span className="am-offre-titre">{o.titre}</span>
              </Link>
            ))}
          </div>
          <Link href="/offres" className="am-tout">Toutes les offres <ArrowRight size={13} aria-hidden /></Link>
        </section>
        </Reveal>
      )}

      {conseil && (
        <Reveal>
        <section className="a-temoin" style={{ marginTop: 26 }}>
          <TexteReplie lignes={4}>{conseil.conseil}</TexteReplie>
          <Link href={`/profil/${conseil.id}`} className="qui">
            <Avatar profil={{ prenom: conseil.prenom, nom: conseil.nom, photo: conseil.photo_url }} className="am-conseil-photo" />
            <div>
              <b>{conseil.prenom} {conseil.nom}</b>
              <span>Promotion {conseil.promotions?.numero} · voir son parcours</span>
            </div>
          </Link>
          <Link href="/conseils" className="am-tout" style={{ marginTop: 14, color: "var(--bleu-texte)" }}>
            Tous les conseils par thème <ArrowRight size={13} aria-hidden />
          </Link>
        </section>
        </Reveal>
      )}

      <Reveal>
      <section className="a-section" style={{ paddingBottom: 30 }}>
        <h2 className="a-titre">Chercher par domaine</h2>
        <div className="bu-roue-mobile">
        <Roue3D memo="membre-domaines" classeCarteListe="dom"
          sousRoue="Fais tourner la roue, touche un domaine pour l'explorer."
          sousListe="Touche un domaine pour l'explorer." aria="Domaines — flèches haut et bas pour parcourir"
          items={DOMAINES.filter((d) => d.cle !== "autre").map((d) => ({
            cle: d.cle,
            href: `/annuaire?domaine=${d.cle}`,
            rendu: (
              <>
                <span className="pictol"><IconeDomaine domaine={d.cle} /></span>
                <span className="txt"><b>{d.nom}</b><span>{d.detail}</span></span>
                <span className="fl" aria-hidden>→</span>
              </>
            ),
          }))} />
        </div>
        {/* grand écran : les mêmes domaines, en grille */}
        <div className="bu-domaines">
          {DOMAINES.filter((d) => d.cle !== "autre").map((d) => (
            <Link key={d.cle} href={`/annuaire?domaine=${d.cle}`} className="dom">
              <span className="pictol"><IconeDomaine domaine={d.cle} /></span>
              <span className="txt"><b>{d.nom}</b><span>{d.detail}</span></span>
              <span className="fl" aria-hidden>→</span>
            </Link>
          ))}
        </div>
      </section>
      </Reveal>

      {parPays && Object.keys(parPays).length > 0 && (
        <Reveal>
        <section className="a-section am-monde" style={{ paddingBottom: 30 }}>
          <h2 className="a-titre">Le réseau dans le monde</h2>
          <p className="a-sous"><span className="bu-tel">Touche un pays pour voir qui y est.</span><span className="bu">Clique sur un pays pour voir qui y est.</span></p>
          <NuagePays parPays={parPays} />
        </section>
        </Reveal>
      )}

      {domainesTries.length > 0 && (
        <Reveal>
        <section className="a-section" style={{ paddingBottom: 30 }}>
          <h2 className="a-titre">Qui fait quoi</h2>
          <p className="a-sous"><span className="bu-tel">Touche un domaine pour voir qui y est.</span><span className="bu">Clique sur un domaine pour voir qui y est.</span></p>
          <div className="am-anneaux">
            {domainesTries.map(([cle, n]) => {
              const pct = Math.round((n / domainesTries[0][1]) * 100);
              return (
                <Link key={cle} href={`/annuaire?domaine=${cle}`} className="am-anneau-bloc">
                  <span className="am-anneau" style={{ background: `conic-gradient(var(--bleu-clair) ${pct * 3.6}deg, var(--ligne) ${pct * 3.6}deg)` }}>
                    <span className="am-anneau-int"><IconeDomaine domaine={cle} taille={18} /></span>
                  </span>
                  <b>{n}</b>
                  <span className="am-anneau-nom">{nomDomaine(cle)}</span>
                </Link>
              );
            })}
          </div>
        </section>
        </Reveal>
      )}

      {promos.length > 0 && (
        <Reveal>
        <section className="a-section am-pierre" style={{ paddingBottom: 30 }}>
          <h2 className="a-titre">Le réseau par promotion</h2>
          <Roue3D memo="membre-promos"
            sousRoue={<><span className="bu-tel">Fais tourner la roue, touche une promotion pour la parcourir.</span><span className="bu">Fais tourner la roue, clique sur une promotion pour la parcourir.</span></>}
            sousListe="Membres inscrits — touche une promotion pour la parcourir." axe="x" pitch={114} hauteur={100}
            classeCarte="am-promo" classeListe="am-promos"
            aria="Promotions — flèches gauche et droite pour parcourir"
            items={promos.map(([num, n]) => ({
              cle: `p${num}`,
              href: `/annuaire?promo=${num}`,
              rendu: (
                <>
                  <b>P{num}</b>
                  <span>{n} membre{n > 1 ? "s" : ""}</span>
                </>
              ),
            }))} />
        </section>
        </Reveal>
      )}

      <RestaurerDefilement />
    </RafraichirPage>
      <TabBar />
    </main>
  );
}
