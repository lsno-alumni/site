import { Star } from "lucide-react";
import { occasionsProches } from "@/lib/occasions";
import CarnetOccasion from "@/components/CarnetOccasion";

// Les éléments du décor d'occasion posés dans les accueils (voir
// lib/occasions.js). Ils sont écrits dans la page dès qu'une occasion est en
// cours à un jour près, et restent invisibles tant que <html> ne porte pas
// data-occasion="<id>" : c'est occasions.css qui les montre.

// Le drapeau du Burkina Faso, dessiné aux proportions officielles (2:3) : deux bandes horizontales
// égales, rouge en haut, verte en bas, une étoile jaune-or à cinq branches au centre. Les teintes
// sont celles de l'occasion (--oc-1/2/3) : la Constitution nomme les couleurs sans les chiffrer.
function DrapeauBF() {
  return (
    <svg className="oc-drapeau" viewBox="0 0 90 60" role="img" aria-label="Drapeau du Burkina Faso">
      <rect width="90" height="30" fill="var(--oc-1)" />
      <rect y="30" width="90" height="30" fill="var(--oc-3)" />
      <path fill="var(--oc-2)" d="M45 20l2.25 6.91h7.26l-5.88 4.27 2.25 6.91L45 33.82l-5.88 4.27 2.25-6.91-5.88-4.27h7.26z" />
    </svg>
  );
}
const EMBLEMES = { "drapeau-bf": DrapeauBF };

// le ruban tissé en haut de l'en-tête, avec son médaillon
export function RubanOccasion() {
  return occasionsProches().map((o) => (
    <div key={o.id} className={`oc-ruban oc-${o.id}`} aria-hidden>
      <i><Star size={7} fill="currentColor" strokeWidth={0} /></i>
    </div>
  ));
}

// la pastille de date, au-dessus du titre
export function MotOccasion() {
  return occasionsProches().map((o) => (
    <p key={o.id} className={`oc-mot oc-${o.id}`}>{o.mot}</p>
  ));
}

// le visuel officiel de l'occasion, s'il y en a un : posé sur la photo des deux accueils. Téléphone : dans le flux,
// juste au-dessus des mots, la pastille centrée sous lui (occasions.css). Grand écran : sur la photo (bureau.css).
export function VisuelOccasion() {
  return occasionsProches().filter((o) => o.visuel).map((o) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img key={o.id} className={`oc-visuel oc-${o.id}`} src={o.visuel.src} alt={o.visuel.alt}
      width={o.visuel.largeur} height={o.visuel.hauteur} decoding="async" draggable={false} />
  ));
}

// les mots de la carte : la date, le thème, le salut de l'Amicale
function MotsOccasion({ o }) {
  return (
    <>
      <small>{o.date}</small>
      <h2>{o.titre[0]} <em>{o.titre[1]}</em></h2>
      {o.theme && (
        <p className="oc-theme">
          <span>Thème de la célébration</span>
          «&nbsp;{o.theme}&nbsp;»
        </p>
      )}
      <p>{o.salut}</p>
    </>
  );
}
// l'emblème et la devise
function NationOccasion({ o }) {
  if (!o.embleme && !o.devise) return null;
  return (
    <div className="oc-nation">
      {o.embleme && (() => { const Embleme = EMBLEMES[o.embleme]; return <Embleme />; })()}
      {o.devise && <p className="oc-devise">{o.devise}</p>}
    </div>
  );
}

// La carte de l'occasion. Deux formes : la carte simple, ou — quand l'occasion a un carnet (champ « carnet » du
// calendrier) — un bloc-notes dont la carte est la première page (CarnetOccasion).
export function CarteOccasion() {
  return occasionsProches().map((o) => (o.carnet ? (
    <CarnetOccasion key={o.id} id={o.id} nom={o.nom}>
      <MotsOccasion o={o} />
      <NationOccasion o={o} />
    </CarnetOccasion>
  ) : (
    <section key={o.id} className={`oc-carte oc-${o.id}`} aria-label={o.nom}>
      <div className="oc-lisiere" aria-hidden />
      <div className="oc-corps">
        <div><MotsOccasion o={o} /></div>
        <NationOccasion o={o} />
      </div>
      <div className="oc-frise" aria-hidden />
    </section>
  )));
}
