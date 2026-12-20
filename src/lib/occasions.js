// Décor d'occasion.
// Quelques jours par an, le site porte un habit de circonstance (le 11-Décembre
// d'abord, puis les fêtes de fin d'année). Tout tient en trois endroits :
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
  // Les fêtes de fin d'année, en deux temps sous le même habit (bleu nuit, or, ambre) : les vœux de fêtes jusqu'au
  // 31 décembre, puis ceux du Nouvel An dès le 1er janvier à minuit (heure de Ouagadougou). Aucune fête religieuse
  // n'est nommée : choix de l'administrateur (20/12/2026). Carte simple, sans carnet.
  {
    id: "fetes-fin-annee",
    debut: "2026-12-20", fin: "2026-12-31",   // premier jour avancé du 22 au 20 par l'administrateur (20/12/2026)
    nom: "Fêtes de fin d’année",
    mot: "Joyeuses fêtes de fin d’année",
    date: "Décembre 2026",
    titre: ["Joyeuses fêtes", "de fin d’année"],
    salut: "L’Amicale souhaite de belles fêtes à tous les anciens du lycée, au pays et partout dans le monde. Que cette fin d’année vous trouve en paix, auprès de ceux que vous aimez.",
    // à la place de l'emblème : le millésime en grands chiffres, et une ligne à côté
    embleme: "millesime", annee: "2026",
    devise: "Merci pour cette année passée ensemble.",
    // la photo d'accueil (la place des Cinéastes de Ouagadougou, la nuit) : licence CC BY-SA, qui demande de citer
    // l'auteur, la licence et la modification — le crédit s'affiche au pied de la carte
    credit: { sujet: "la place des Cinéastes à Ouagadougou", auteur: "Wegmann", page: "https://commons.wikimedia.org/wiki/File:Ouagadougou_place_cineaste.JPG", licence: "CC BY-SA 3.0" },
  },
  {
    id: "nouvel-an",
    debut: "2027-01-01", fin: "2027-01-04",
    nom: "Nouvel An 2027",
    mot: "Bonne année 2027",
    date: "Janvier 2027",
    titre: ["Bonne et heureuse", "année 2027"],
    salut: "L’Amicale présente ses meilleurs vœux à tous les anciens du lycée, au pays et partout dans le monde : santé, paix et réussite, pour vous et pour vos familles.",
    embleme: "millesime", annee: "2027",
    devise: "Que cette année nous rapproche encore.",
    // la photo d'accueil : le lever du soleil à Loumbila (CC BY-SA, crédit au pied de la carte)
    credit: { sujet: "le lever du soleil à Loumbila", auteur: "Bationo Kilayé", page: "https://commons.wikimedia.org/wiki/File:Le_lev%C3%A9_du_soleil.jpg", licence: "CC BY-SA 4.0" },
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
