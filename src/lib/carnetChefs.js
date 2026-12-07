// Le carnet du 11-Décembre : les chefs de l'État du pays, de l'indépendance à aujourd'hui.
// Une page par chef (photo, dates, une ligne, une citation quand sa source est sûre) ; au bas de chaque page, la
// devinette qui annonce le suivant. Tous ceux qui ont tenu la tête de l'État y sont, même quelques jours.
// Dates : là où les sources divergent, on a retenu le 3 janvier 1966, le 8 novembre 1982 et le 21 novembre 2014.
// Une citation n'entre ici qu'avec sa source (un discours daté, relu sur un texte intégral) : sinon, pas de citation.
// Les photos sont dans public/img/occasions/chefs/ (portraits 480 × 600) — sources et crédits : CONTRIBUTING.md.

export const CHEFS = [
  {
    nom: "Maurice Yaméogo", pastille: "Yaméogo", initiale: "M. ",
    annees: "1960 – 1966",
    titre: "Président de la République",
    dates: "5 août 1960 – 3 janvier 1966",
    ligne: "Élu par l’Assemblée en 1959 ; remet le pouvoir à l’armée après un soulèvement populaire.",
    citation: "Aujourd’hui, 5 août 1960, à zéro heure, au nom du droit naturel de l’homme à la liberté, à l’égalité, à la fraternité, je proclame solennellement l’indépendance de la République de Haute-Volta.",
    source: "Proclamation radiodiffusée du 5 août 1960",
    photo: "/img/occasions/chefs/01-yameogo.webp"
  },
  {
    nom: "Sangoulé Lamizana", pastille: "Lamizana", initiale: "S. ",
    annees: "1966 – 1980",
    titre: "Chef de l’État, président de la République",
    dates: "3 janvier 1966 – 25 novembre 1980",
    ligne: "Chef d’état-major porté au pouvoir en 1966 ; élu en 1978 ; renversé par un coup d’État.",
    citation: null,
    source: null,
    photo: "/img/occasions/chefs/02-lamizana.webp"
  },
  {
    nom: "Saye Zerbo", pastille: "Zerbo", initiale: "S. ",
    annees: "1980 – 1982",
    titre: "Président du Comité militaire de redressement pour le progrès national",
    dates: "25 novembre 1980 – 7 novembre 1982",
    ligne: "Arrive par le coup d’État de novembre 1980 ; renversé par celui de novembre 1982.",
    citation: null,
    source: null,
    photo: "/img/occasions/chefs/03-zerbo.webp"
  },
  {
    nom: "Jean-Baptiste Ouédraogo", pastille: "Ouédraogo", initiale: "J.-B. ",
    annees: "1982 – 1983",
    titre: "Président du Conseil de salut du peuple",
    dates: "8 novembre 1982 – 4 août 1983",
    ligne: "Désigné par les militaires après le coup d’État de 1982 ; renversé le 4 août 1983.",
    citation: null,
    source: null,
    photo: "/img/occasions/chefs/04-ouedraogo.webp"
  },
  {
    nom: "Thomas Sankara", pastille: "Sankara", initiale: "T. ",
    annees: "1983 – 1987",
    titre: "Président du Conseil national de la révolution",
    dates: "4 août 1983 – 15 octobre 1987",
    ligne: "Porté au pouvoir par le coup d’État d’août 1983 ; tué lors de celui d’octobre 1987.",
    citation: "L’esclave qui n’est pas capable d’assumer sa révolte ne mérite pas que l’on s’apitoie sur son sort. […] Seule la lutte libère.",
    source: "Discours devant l'Assemblée générale des Nations unies, New York, 4 octobre 1984",
    photo: "/img/occasions/chefs/05-sankara.webp"
  },
  {
    nom: "Blaise Compaoré", pastille: "Compaoré", initiale: "B. ",
    annees: "1987 – 2014",
    titre: "Président du Front populaire, puis président du Faso",
    dates: "15 octobre 1987 – 31 octobre 2014",
    ligne: "Arrive par le coup d’État de 1987 ; élu quatre fois ; démissionne lors de l’insurrection.",
    citation: null,
    source: null,
    photo: "/img/occasions/chefs/06-compaore.webp"
  },
  {
    nom: "Honoré Nabéré Traoré", court: "Honoré Traoré", pastille: "Traoré", initiale: "H. ",
    annees: "2014",
    titre: "Chef de l’État autoproclamé",
    dates: "31 octobre – 1er novembre 2014",
    ligne: "Chef d’état-major, se déclare chef de l’État ; l’armée lui préfère Zida le lendemain.",
    citation: null,
    source: null,
    photo: "/img/occasions/chefs/07-traore-honore.webp"
  },
  {
    nom: "Yacouba Isaac Zida", court: "Isaac Zida", pastille: "Zida", initiale: "I. ",
    annees: "2014",
    titre: "Chef de l’État de la transition",
    dates: "1er – 21 novembre 2014",
    ligne: "Désigné par l’armée ; transmet le pouvoir au président civil de la Transition, devient Premier ministre.",
    citation: "J’assume désormais, à partir d’aujourd’hui, les responsabilités de chef de cette transition et de chef de l’État.",
    source: "Déclaration télévisée, nuit du 31 octobre au 1er novembre 2014",
    photo: "/img/occasions/chefs/08-zida.webp"
  },
  {
    nom: "Michel Kafando", pastille: "Kafando", initiale: "M. ",
    annees: "2014 – 2015",
    titre: "Président de la Transition, président du Faso",
    dates: "21 novembre 2014 – 29 décembre 2015",
    ligne: "Désigné par un collège ; écarté du 17 au 23 septembre 2015 ; passe le pouvoir au président élu.",
    citation: "À présent, libre de mes mouvements, je reprends du service.",
    source: "Ouagadougou, 23 septembre 2015",
    photo: "/img/occasions/chefs/09-kafando.webp"
  },
  {
    nom: "Gilbert Diendéré", pastille: "Diendéré", initiale: "G. ",
    annees: "septembre 2015",
    titre: "Président du Conseil national pour la démocratie",
    dates: "17 – 23 septembre 2015",
    ligne: "Prend le pouvoir avec la garde présidentielle ; y renonce au bout d’une semaine.",
    citation: "Pour moi, le putsch est terminé, on n’en parle plus.",
    source: "Ouagadougou, 23 septembre 2015",
    photo: "/img/occasions/chefs/10-diendere.webp"
  },
  {
    nom: "Roch Marc Christian Kaboré", court: "Roch Kaboré", pastille: "Kaboré", initiale: "R. ",
    annees: "2015 – 2022",
    titre: "Président du Faso",
    dates: "29 décembre 2015 – 24 janvier 2022",
    ligne: "Élu en 2015, réélu en 2020 ; renversé par le coup d’État du 24 janvier 2022.",
    citation: null,
    source: null,
    photo: "/img/occasions/chefs/11-kabore.webp"
  },
  {
    nom: "Paul-Henri Sandaogo Damiba", court: "Paul-Henri Damiba", pastille: "Damiba", initiale: "P.-H. ",
    annees: "2022",
    titre: "Président du MPSR, président de la Transition",
    dates: "24 janvier – 30 septembre 2022",
    ligne: "Arrive par le coup d’État de janvier 2022 ; renversé par celui de septembre 2022.",
    citation: "Notre agenda est unique et il est clair : la sauvegarde de notre peuple et la refondation de notre Nation.",
    source: "Première adresse à la nation, 27 janvier 2022",
    photo: "/img/occasions/chefs/12-damiba.webp"
  },
  {
    nom: "Ibrahim Traoré", pastille: "Traoré", initiale: "I. ",
    annees: "depuis 2022",
    titre: "Président du Faso, chef de l’État",
    dates: "depuis le 30 septembre 2022",
    ligne: "Arrive par le coup d’État du 30 septembre 2022 ; en fonction.",
    citation: "Nous pouvons gagner cette bataille, nous pouvons gagner cette guerre.",
    source: "Prestation de serment, 21 octobre 2022",
    photo: "/img/occasions/chefs/13-traore-ibrahim.webp"
  }
];

export const CREDITS_PHOTOS = "Photos : Présidence du Faso, Wikimedia Commons (Commission européenne, Département d’État des États-Unis, Bamjo226), Burkina 24, Dakaractu, Kouma Média, L’Alsace/AFP, El Mundo.";

// la devinette qui annonce le chef n° i (0 = le premier) : la question et trois noms, dont le bon.
// Sur les pastilles : le nom d'usage (champ « court ») quand le nom complet est long ; sur téléphone, le nom de famille
// (champ « pastille ») précédé de l'initiale du prénom (champ « initiale »). Les trois noms doivent tenir sur UNE ligne
// d'un téléphone, sinon la page — et tout le bloc avec elle — s'allonge.
export function devinette(i) {
  const c = CHEFS[i];
  let question;
  if (c.dates.startsWith("depuis")) question = c.dates.charAt(0).toUpperCase() + c.dates.slice(1) + ", qui dirige le pays ?";
  else {
    const [debut, fin] = c.dates.split(" – ");
    // Gilbert Diendéré : sa semaine tombe au milieu du mandat de Michel Kafando
    question = `Du ${debut} au ${fin}, ${c.nom === "Gilbert Diendéré" ? "qui s’est emparé du pouvoir" : "qui dirigeait le pays"} ?`;
  }
  const autres = [i + 1, i - 2, i + 2, i - 1, i + 3, i - 3].filter((k) => k >= 0 && k < CHEFS.length).slice(0, 2);
  const noms = [i, ...autres];
  for (let k = 0; k < i % 3; k++) noms.push(noms.shift());   // la bonne réponse ne tombe pas toujours au même endroit
  return { question, noms: noms.map((k) => ({ nom: CHEFS[k].court || CHEFS[k].nom, pastille: CHEFS[k].pastille, initiale: CHEFS[k].initiale, juste: k === i })) };
}
