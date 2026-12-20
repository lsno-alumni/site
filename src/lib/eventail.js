// Les places des cartes de l'éventail « Ils viennent d'arriver » (components/Eventail.js).
// Les cartes sont tenues comme une main de cartes : toutes visibles, la main toujours symétrique, quel que soit
// leur nombre (demande de l'administrateur, 20/12/2026 — avant, à quatre cartes, celle qui n'avait pas de
// vis-à-vis se cachait derrière la carte de face).
//  - nombre impair : la carte de face est au milieu (place 0), les autres de part et d'autre (±1, ±2) ;
//  - nombre pair : la main n'a pas de carte au milieu. Les places sont des demies (±0,5, ±1,5) et la carte de face
//    tient celle juste à gauche du centre. Les deux cartes du milieu sont le miroir l'une de l'autre (même angle,
//    même taille) : la carte de face n'est distinguée que par sa netteté et parce qu'elle est au-dessus.
// Rend, pour chaque carte : sa place (multipliée par l'angle et le décalage dans la feuille de style), si elle
// est la carte de face, et sa profondeur (la carte de face au-dessus, puis ses voisines de proche en proche).
export function placesEventail(n, actif) {
  const pair = n % 2 === 0;
  return Array.from({ length: n }, (_, i) => {
    let rang = i - actif;               // rang par rapport à la carte de face : -1 à sa gauche, +1 à sa droite…
    if (rang > n / 2) rang -= n;
    if (rang <= -n / 2) rang += n;      // nombre pair : le rang -n/2 et le rang +n/2 désignent la même place, toujours comptée à droite
    return { place: pair ? rang - 0.5 : rang, devant: rang === 0, profondeur: 10 - Math.abs(rang) };
  });
}
