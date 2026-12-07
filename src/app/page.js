import Link from "next/link";
import Reveal from "@/components/Reveal";
import Compteur from "@/components/Compteur";
import Poussiere from "@/components/Poussiere";
import MenuPublic from "@/components/MenuPublic";
import IconeDomaine from "@/components/IconeDomaine";
import Roue3D from "@/components/Roue3D";
import ChoixTheme from "@/components/ChoixTheme";
import NuagePays from "@/components/NuagePays";
import { RubanOccasion, MotOccasion, CarteOccasion, VisuelOccasion } from "@/components/DecorOccasion";
import { DOMAINES, PAYS } from "@/lib/donnees";
import { statsPubliques, utilisateurCourant, donneesAccueilMembre } from "@/lib/api";
import AccueilMembre from "./AccueilMembre";

export const dynamic = "force-dynamic";

// La même adresse sert deux accueils :
//  - membre VALIDÉ connecté  -> accueil personnel (nouveaux, offres, conseil)
//  - visiteur / compte en attente -> la vitrine publique (agrégats anonymes)
export default async function Accueil() {
  const moi = await utilisateurCourant();
  if (moi && moi.statut_compte === "valide") {
    const donnees = await donneesAccueilMembre(moi);
    return <AccueilMembre moi={moi} donnees={donnees} />;
  }

  const stats = await statsPubliques();
  const parDomaine = stats.parDomaine;
  // même agrégat anonyme que l'accueil connecté : un chiffre par pays
  const aDesPays = Object.keys(stats.parPays ?? {}).length > 0;

  return (
    <main className="page bu-accueil">
      <header className="a-hero">
        <RubanOccasion />   {/* décor d'occasion : invisible hors période (lib/occasions.js) */}
        <Poussiere />
        <div className="a-nav">
          <div className="a-marque">
            <img className="sceau" src="/img/logo.jpg" alt="Blason du LSNO" /> LSNO Amicale
          </div>
          <MenuPublic />
          {/* grand écran : les liens en clair, à la place du menu replié */}
          <nav className="bu-nav" aria-label="Navigation">
            <Link href="/a-propos">À propos</Link>
            <Link href="/connexion">Se connecter</Link>
            <Link href="/inscription" className="btn btn-or">Rejoindre le réseau</Link>
            <ChoixTheme compact />
          </nav>
        </div>
        <VisuelOccasion ou="photo" />
        <MotOccasion />
        <p className="tagline">
          {stats.anciens} ancien{stats.anciens > 1 ? "s" : ""} · {stats.pays} pays
        </p>
        <h1>Tes aînés sont<br />déjà <em>passés par là.</em></h1>
        <p className="pitch">
          Retrouve les anciens du Lycée Scientifique National, par domaine, promotion ou pays.
        </p>
        <div className="a-cta">
          <Link href="/inscription" className="btn btn-or">Rejoindre le réseau</Link>
          <Link href="/connexion" className="btn btn-nu">Se connecter</Link>
        </div>
      </header>
      <div className="a-stats">
        <div className="a-stat"><b><Compteur valeur={stats.anciens} /></b><span>ancien{stats.anciens > 1 ? "s" : ""}</span></div>
        <div className="a-stat"><b><Compteur valeur={stats.pays} /></b><span>pays</span></div>
        <div className="a-stat"><b><Compteur valeur={stats.promotions} /></b><span>promotions</span></div>
      </div>
      <CarteOccasion visuel={false} />   {/* le visuel officiel est déjà sur la photo */}
      {/* grand écran : la règle des promotions, de la première à aujourd'hui (P1 = entrée 2017, bac 2020) */}
      <div className="bu-regle" aria-label="Les promotions">
        <span className="bu-regle-titre">Les promotions</span>
        {Array.from({ length: stats.promotions }, (_, i) => {
          const bac = 2020 + i; const enCours = bac > new Date().getFullYear();
          return (
            <Link key={i} href="/annuaire" className={enCours ? "en-cours" : ""} style={{ "--i": i }}>
              <b>P{i + 1}</b><small>{enCours ? "au lycée" : `bac ${bac}`}</small>
            </Link>
          );
        })}
      </div>

      <Reveal>
      <section className="a-section">
        <h2 className="a-titre">Qui fait quoi ?</h2>
        <div className="bu-roue-mobile">
        <Roue3D memo="public-domaines" classeCarteListe="dom"
          sousRoue="Fais tourner la roue, touche un domaine pour voir qui contacter."
          sousListe="Choisis un domaine, découvre qui contacter." aria="Domaines — flèches haut et bas pour parcourir"
          items={DOMAINES.filter((d) => d.cle !== "autre").map((d) => ({
            cle: d.cle,
            href: `/annuaire?domaine=${d.cle}`,
            rendu: (
              <>
                <span className="pictol"><IconeDomaine domaine={d.cle} /></span>
                <span className="txt"><b>{d.nom}</b><span>{d.detail}</span></span>
                <span className="nb"><Compteur valeur={parDomaine[d.cle] ?? 0} /></span>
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
              <span className="nb"><Compteur valeur={parDomaine[d.cle] ?? 0} /></span>
              <span className="fl" aria-hidden>→</span>
            </Link>
          ))}
        </div>
      </section>
      </Reveal>

      <Reveal>
      <section className="a-section am-monde" style={{ paddingBottom: 30 }}>
        <h2 className="a-titre">
          {stats.pays > 1
            ? `${stats.pays} pays et ça continue`
            : "Un réseau qui s'étend"}
        </h2>
        <p className="a-sous">
          {stats.pays > 1
            ? "Où que tu veuilles aller, un ancien y est peut-être déjà."
            : "Du Burkina vers le monde : chaque nouvel inscrit étend la carte."}
        </p>
        {aDesPays && <NuagePays parPays={stats.parPays} />}
        {!aDesPays && (
        <div className="a-pays">
          <span><img className="drapo" src={PAYS.BF.drapeau} alt="" /> Burkina Faso</span>
          <span><img className="drapo" src={PAYS.MA.drapeau} alt="" /> Maroc</span>
          <span><img className="drapo" src={PAYS.FR.drapeau} alt="" /> France</span>
          <span><img className="drapo" src={PAYS.CA.drapeau} alt="" /> Canada</span>
          <span><img className="drapo" src={PAYS.SN.drapeau} alt="" /> Sénégal</span>
          <span>et ailleurs…</span>
        </div>
        )}
      </section>
      </Reveal>

      <Reveal>
      <section className="a-temoin">
        <p>
          Un ancien m&apos;a orientée vers la bourse qui a changé ma vie.
          C&apos;est exactement pour ça que ce réseau existe.
        </p>
        <div className="qui">
          <div><b>Une ancienne de la promotion 4</b><span>Génie civil, Rabat</span></div>
        </div>
      </section>
      </Reveal>

      <footer className="pied-public">
        <div className="bu-pied">
          <div>
            <img className="ecusson" src="/img/logo.jpg" alt="" style={{ marginBottom: 10 }} />
            <p className="tagline" style={{ color: "var(--bleu-texte)" }}>Travail · Excellence · Discipline</p>
            <p style={{ marginTop: 8 }}>LSNO Amicale, le réseau des anciens du Lycée Scientifique National de Ouagadougou. Réservé aux anciens et aux élèves, validés par leur promotion.</p>
          </div>
          <div>
            <h4>Le lycée</h4>
            <p>Lycée Scientifique National de Ouagadougou<br />Ouagadougou, Burkina Faso<br />Série C · Promotions 2017 → aujourd&apos;hui</p>
          </div>
          <div>
            <h4>Le réseau</h4>
            <Link href="/inscription">Rejoindre le réseau</Link>
            <Link href="/connexion">Se connecter</Link>
            <Link href="/a-propos">À propos</Link>
            <Link href="/conditions">Conditions &amp; confidentialité</Link>
          </div>
        </div>
        <img className="ecusson" src="/img/logo.jpg" alt="" />
        <p className="tagline" style={{ color: "var(--bleu-texte)" }}>Travail · Excellence · Discipline</p>
        <p style={{ marginTop: 8 }}>
          Lycée Scientifique National de Ouagadougou<br />
          Ouagadougou, Burkina Faso · Série C · Promotions 2017 → aujourd&apos;hui
        </p>
      </footer>
    </main>
  );
}
