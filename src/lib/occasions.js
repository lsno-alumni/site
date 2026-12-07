// Décor d'occasion.
// Quelques jours par an, le site porte un habit de circonstance (le 11-Décembre
// d'abord). Tout tient en trois endroits :
//  - ce fichier : le CALENDRIER (dates, textes) ;
//  - src/app/occasions.css : l'habit, entièrement rangé sous
//    [data-occasion="<id>"] — hors période, aucune règle ne s'applique ;
//  - src/components/DecorOccasion.js : les éléments posés dans les
//    accueils (ruban, pastille de date, visuel officiel, carte ou carnet).
// Comme le thème, l'attribut data-occasion est écrit sur <html> AVANT le
// premier rendu par un script en ligne du layout (SCRIPT_OCCASION) : pas de
// clignotement. Les dates se lisent en heure de Ouagadougou, qui est l'heure
// universelle : toISOString() suffit, quel que soit le fuseau de l'appareil.
//
// Un administrateur peut retirer le décor à tout moment (Validation → État du
// système, réglage « decor_occasion », migration 87). La base n'étant lue
// qu'après le premier rendu, chaque appareil retient un retrait (CLE) pour ne
// pas rhabiller la page une fraction de seconde à l'ouverture suivante.
//
// Ajouter une occasion : une entrée ci-dessous, un bloc dans occasions.css,
// une image dans public/img/occasions/ (voir CONTRIBUTING.md).

export const CLE = "lsno-decor";           // sur l'appareil : "non" quand le décor a été retiré par un admin
export const REGLAGE = "decor_occasion";   // table reglages
export const RPC = "decor_occasion_actif"; // lecture ouverte aux visiteurs (migration 87)

export const OCCASIONS = [
  {
    id: "11-decembre",
    debut: "2026-12-06", fin: "2026-12-15",   // jours inclus
    nom: "11-Décembre",
    mot: "11-Décembre · 66 ans d’indépendance",
    date: "11-Décembre 2026",
    titre: ["66 ans", "d’indépendance"],
    // thème officiel de la célébration 2026, tel que publié par la presse nationale
    theme: "Révolution progressiste populaire au Burkina Faso : une consécration des résistances à la domination coloniale et à l’impérialisme",
    salut: "L’Amicale salue tous les anciens du lycée, au pays et partout dans le monde.",
    // deux symboles officiels de l'État (article 34 de la Constitution) : le drapeau et la devise.
    // Pas les armoiries : voir CONTRIBUTING.md, « Le décor d'occasion ».
    embleme: "drapeau-bf",
    // le visuel officiel de la célébration 2026 (Comité national d'organisation), sans fond : posé sur la photo des
    // deux accueils. Fichier fourni par l'administrateur — voir CONTRIBUTING.md.
    visuel: { src: "/img/occasions/11-decembre-visuel.webp", largeur: 1000, hauteur: 813, alt: "Visuel officiel du 11-Décembre 2026 : Célébration de l’Indépendance, Burkina Faso" },
    devise: "La Patrie ou la Mort, nous Vaincrons",   // loi constitutionnelle n°033-2024/ALT du 29 octobre 2024
    // la carte devient un carnet dont on tourne les pages : le tour des chefs de l'État (lib/carnetChefs.js,
    // components/CarnetOccasion.js). Sans ce champ, une occasion garde la carte simple.
    carnet: "chefs-etat",
  },
];

const jour = (date) => date.toISOString().slice(0, 10);
const UN_JOUR = 24 * 60 * 60 * 1000;

// l'occasion en cours à cette date, ou null
export function occasionLe(date = new Date()) {
  const j = jour(date);
  return OCCASIONS.find((o) => j >= o.debut && j <= o.fin) ?? null;
}

// les occasions en cours à un jour près : ce que le serveur écrit dans la page.
// La marge couvre l'écart entre l'heure du rendu et celle de l'appareil ; c'est
// la feuille de style qui décide de l'affichage, à partir de data-occasion.
export function occasionsProches(date = new Date()) {
  const veille = jour(new Date(date.getTime() - UN_JOUR));
  const lendemain = jour(new Date(date.getTime() + UN_JOUR));
  return OCCASIONS.filter((o) => lendemain >= o.debut && veille <= o.fin);
}

// navigateur : applique l'état de l'interrupteur (true = décor permis) et le retient sur l'appareil
export function poserDecor(permis) {
  try {
    if (permis) localStorage.removeItem(CLE);
    else localStorage.setItem(CLE, "non");
  } catch { /* stockage indisponible : l'état vaut pour la page */ }
  const racine = document.documentElement;
  const o = permis ? occasionLe() : null;
  if (o) racine.setAttribute("data-occasion", o.id);
  else racine.removeAttribute("data-occasion");
}

// Script exécuté avant le premier rendu (layout.js) : autonome, sans import —
// COPIE de occasionLe, avec le calendrier réduit aux dates.
export const SCRIPT_OCCASION = `(function(){try{if(localStorage.getItem("${CLE}")==="non")return}catch(e){}var j=new Date().toISOString().slice(0,10),l=${JSON.stringify(OCCASIONS.map((o) => [o.id, o.debut, o.fin]))};for(var i=0;i<l.length;i++)if(j>=l[i][1]&&j<=l[i][2]){document.documentElement.setAttribute("data-occasion",l[i][0]);break}})();`;
