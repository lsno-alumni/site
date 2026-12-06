"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, PlayCircle } from "lucide-react";
import RetourDynamique from "@/components/RetourDynamique";
import TourNouveautes from "@/components/TourNouveautes";
import { GESTES, GESTES_BUREAU, cartesPour, fichesPour, useTourEtat } from "@/lib/tour";

// La page « Mode d'emploi » : tout ce qu'on peut faire dans le réseau, en trois
// parties (trouver et contacter, participer, régler), puis les gestes à
// connaître ; et « Refaire le tour », qui n'en montre que l'essentiel.
// Jusqu'au 06/12 la page ne listait que les cartes du tour — donc seulement le
// réseau social, sans l'annuaire, les offres, les conseils ni les réglages.
export default function ModeEmploi() {
  const [tour, setTour] = useState(false);
  const etat = useTourEtat();
  const cartes = cartesPour(etat?.role);   // le tour ; la carte « Ta promo » n'apparaît qu'aux délégués et admins
  const parties = fichesPour(etat?.role);  // la page
  let numero = 0;
  return (
    <>
      <header className="n-tete tete-nouveautes">
        <RetourDynamique secours="/a-propos" />
        <h1>Le <em>mode d’emploi</em></h1>
        <p className="cpt">Ce que tu peux faire dans le réseau, et comment.</p>
      </header>
      <div className="nv-corps">
        <button type="button" className="btn btn-or nv-refaire" onClick={() => setTour(true)}><PlayCircle size={18} aria-hidden /> Refaire le tour</button>
        {parties.map((partie) => (
          <Fragment key={partie.cle}>
            <h2 className="nv-partie" id={`nv-${partie.cle}`}>{partie.titre}</h2>
            {partie.fiches.map((c) => (
              <article key={c.cle} className="nv-carte" id={`nv-${c.cle}`}>
                <span className="nv-num">{++numero}</span>
                <div className="nv-texte">
                  <h3>{c.titre}</h3>
                  <p className="nv-accroche">{c.accroche}</p>
                  <ul>{c.points.map((p) => <li key={p}><Check size={14} aria-hidden /> {p}</li>)}</ul>
                  <Link href={c.lien} className="nv-lien">Y aller <ArrowRight size={14} aria-hidden /></Link>
                </div>
                <div className="nv-cadre"><img src={c.image} alt="" loading="lazy" onError={(e) => { e.currentTarget.parentElement.style.display = "none"; }} /></div>
              </article>
            ))}
          </Fragment>
        ))}
        <section className="nv-gestes">
          <h2>Les gestes à connaître</h2>
          <dl>
            {GESTES.map((g) => <div key={g.titre} className="bu-tel"><dt>{g.titre}</dt><dd>{g.texte}</dd></div>)}
            {GESTES_BUREAU.map((g) => <div key={g.titre} className="bu"><dt>{g.titre}</dt><dd>{g.texte}</dd></div>)}
          </dl>
        </section>
      </div>
      {tour && <TourNouveautes cartes={cartes} onFermer={() => setTour(false)} />}
    </>
  );
}
