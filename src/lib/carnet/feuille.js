// La feuille souple du carnet : une petite simulation, vue de profil.
// La feuille est une chaîne de points reliés par des segments de longueur fixe, suivie sur ses DEUX bords (gauche et
// droit) pour qu'elle puisse se vriller quand on la prend par un coin. Repère : y descend le long du bloc (0 = le bord
// haut, où la feuille est collée), z vient vers le lecteur. Le bloc est un plan (z = 0, y > 0) qu'un point ne traverse
// pas : pour passer derrière, la feuille doit franchir le bord haut. La pesanteur tire vers le bas et un peu vers le
// bloc (il est incliné comme sur un chevalet) : une page lâchée devant retombe à plat, une page passée par-dessus
// pend derrière et ne laisse voir que sa boucle au-dessus du bord.
export function creerFeuille(H, rayon) {
  const NB = 7, LB = 6, NL = 12;        // segments courts près de la colle (la boucle y est serrée), longs ensuite
  const l = [];
  for (let i = 0; i < NB; i++) l.push(LB);
  for (let i = 0; i < NL; i++) l.push((H - NB * LB) / NL);
  const N = l.length;
  const s = [0];
  for (let i = 0; i < N; i++) s.push(s[i] + l[i]);

  const Z0 = .8;                        // la feuille repose un rien devant le bloc
  const R = rayon || 10, ZB = 2 * R;              // le haut du bloc est arrondi (les pages tournées s'y enroulent) : rayon, épaisseur
  const PESANTEUR = 2600, PENTE = .5;   // px/s², inclinaison du bloc en radians
  const gy = PESANTEUR * Math.cos(PENTE), gz = -PESANTEUR * Math.sin(PENTE);
  const AMORTI = .982;                  // frottement de l'air, par pas
  const TOURS = 14;                     // passes de contraintes par pas
  const RAIDEUR = .02;                  // résistance du papier à la pliure
  const GUIDE = .15;                    // la colle : le début de la feuille suit la direction du reste
  const LISSAGE = .04;                  // ce qui efface les faux plis
  const LIEN = .012;                     // ce qui retient un bord de s'écarter de l'autre (résistance au vrillage)

  const bord = () => ({
    y: Float64Array.from(s), z: new Float64Array(N + 1).fill(Z0),
    py: Float64Array.from(s), pz: new Float64Array(N + 1).fill(Z0),
    cote: new Int8Array(N + 1).fill(1),
  });
  const f = { N, l, s, H, Z0, R, b: [bord(), bord()], prises: [], vitesse: 0, vitesseVue: 0 };

  function sousPas(dt) {
    let vmax = 0;
    for (const B of f.b) {
      for (let i = 1; i <= N; i++) {
        const vy = (B.y[i] - B.py[i]) * AMORTI, vz = (B.z[i] - B.pz[i]) * AMORTI;
        B.py[i] = B.y[i]; B.pz[i] = B.z[i];
        B.y[i] += vy + gy * dt * dt; B.z[i] += vz + gz * dt * dt;
      }
    }
    for (let t = 0; t < TOURS; t++) {
      for (const B of f.b) {
        const { y, z, cote } = B;
        y[0] = 0; z[0] = Z0;
        // la raideur : deux segments voisins résistent à se replier l'un sur l'autre
        for (let i = 1; i < N; i++) {
          const dy = y[i + 1] - y[i - 1], dz = z[i + 1] - z[i - 1], d = Math.hypot(dy, dz) || 1e-6, repos = l[i - 1] + l[i];
          if (d < repos) {
            const k = (repos - d) / d * RAIDEUR;
            if (i === 1) { y[2] += dy * k; z[2] += dz * k; }
            else { y[i - 1] -= dy * k * .5; z[i - 1] -= dz * k * .5; y[i + 1] += dy * k * .5; z[i + 1] += dz * k * .5; }
          }
        }
        // pas de faux pli : chaque point est rappelé vers la ligne de ses deux voisins
        for (let i = 1; i < N; i++) {
          const a = l[i - 1] / (l[i - 1] + l[i]);
          y[i] += (y[i - 1] + (y[i + 1] - y[i - 1]) * a - y[i]) * LISSAGE; z[i] += (z[i - 1] + (z[i + 1] - z[i - 1]) * a - z[i]) * LISSAGE;
        }
        // les prises : le doigt, ou la main qui emporte la page
        for (const p of f.prises) {
          const w = p.poids[B === f.b[0] ? 0 : 1] * p.force;
          if (w > 0) { y[p.i] += (p.y - y[p.i]) * w; z[p.i] += (p.z - z[p.i]) * w; }
        }
        // le début de la feuille, près de la colle, suit la direction du reste : à plat tant que la page est devant,
        // dressé quand on la lève, puis enroulé sur l'arrondi du bord quand elle est passée derrière — c'est le
        // rouleau qu'on voit dépasser
        {
          const j = NB + 2;
          let cap = Math.atan2(z[j] - Z0, y[j]);
          if (cap < 0 && (cote[j] < 0 || z[j] < -R)) cap += 2 * Math.PI;
          cap = Math.max(0, cap);
          const phi = Math.min(Math.PI, cap), courbe = Math.min(1, Math.max(0, (cap - Math.PI / 2) / Math.PI)) / R;
          for (let i = 1; i <= NB; i++) {
            const a = Math.min(2 * Math.PI, phi + courbe * s[i]);
            const ty = courbe > 1e-4 ? (Math.sin(a) - Math.sin(phi)) / courbe : s[i] * Math.cos(phi);
            const tz = Z0 + (courbe > 1e-4 ? (Math.cos(phi) - Math.cos(a)) / courbe : s[i] * Math.sin(phi));
            y[i] += (ty - y[i]) * GUIDE; z[i] += (tz - z[i]) * GUIDE;
          }
        }
        // la longueur : le papier ne s'étire pas
        for (let i = 0; i < N; i++) {
          const dy = y[i + 1] - y[i], dz = z[i + 1] - z[i], d = Math.hypot(dy, dz) || 1e-6, k = (d - l[i]) / d;
          if (i === 0) { y[1] -= dy * k; z[1] -= dz * k; }
          else { y[i] += dy * k * .5; z[i] += dz * k * .5; y[i + 1] -= dy * k * .5; z[i + 1] -= dz * k * .5; }
        }
        // le bloc : on ne le traverse pas ; au-dessus du bord haut, le point choisit son côté et contourne l'arrondi
        for (let i = 1; i <= N; i++) {
          if (y[i] > 0) {
            if (cote[i] > 0) { if (z[i] < Z0) z[i] = Z0; } else if (z[i] > -ZB) z[i] = -ZB;
          } else {
            cote[i] = z[i] >= -R ? 1 : -1;
            const dz = z[i] + R, d = Math.hypot(y[i], dz);
            if (d < R) { const k = R / (d || 1e-6); y[i] *= k; z[i] = -R + dz * k; }
          }
        }
        // la feuille ne change de côté qu'en passant par-dessus le bord : si deux voisins se retrouvent de part et
        // d'autre du bloc, c'est le plus petit des deux morceaux qui remonte au bord pour repasser par-dessus
        for (let i = 1; i < N; i++) {
          if (y[i] > 0 && y[i + 1] > 0 && cote[i] !== cote[i + 1]) {
            let avant = 0, apres = 0;
            for (let j = 1; j <= i; j++) if (cote[j] === cote[i]) avant++;
            for (let j = i + 1; j <= N; j++) if (cote[j] === cote[i + 1]) apres++;
            const j = avant <= apres ? i : i + 1;
            y[j] -= y[j] * .5 + .5;
          }
        }
      }
      // les deux bords se retiennent l'un l'autre
      const A = f.b[0], C = f.b[1];
      for (let i = 1; i <= N; i++) {
        if (A.cote[i] !== C.cote[i] && A.y[i] > 0 && C.y[i] > 0) continue;   // de part et d'autre du bloc : pas de lien à travers lui
        const my = (A.y[i] + C.y[i]) / 2, mz = (A.z[i] + C.z[i]) / 2;
        A.y[i] += (my - A.y[i]) * LIEN; A.z[i] += (mz - A.z[i]) * LIEN;
        C.y[i] += (my - C.y[i]) * LIEN; C.z[i] += (mz - C.z[i]) * LIEN;
      }
    }
    // derrière le bloc, la feuille frotte contre son dos : elle ne se balance pas longtemps
    for (const B of f.b) for (let i = 1; i <= N; i++) if (B.cote[i] < 0 && B.y[i] > 0) { B.py[i] += (B.y[i] - B.py[i]) * .3; B.pz[i] += (B.z[i] - B.pz[i]) * .3; }
    for (const B of f.b) for (let i = 1; i <= N; i++) vmax = Math.max(vmax, Math.abs(B.y[i] - B.py[i]), Math.abs(B.z[i] - B.pz[i]));
    f.vitesse = vmax;
    // ce qui bouge encore parmi ce qu'on voit (devant, ou au-dessus du bord)
    let vue = 0;
    for (const B of f.b) for (let i = 1; i <= N; i++) if (B.cote[i] > 0 || B.y[i] < 12) vue = Math.max(vue, Math.abs(B.y[i] - B.py[i]), Math.abs(B.z[i] - B.pz[i]));
    f.vitesseVue = vue;
  }
  // avance la feuille de dt secondes (découpé en pas fixes de 1/120 s)
  let reste = 0;
  f.avancer = function (dt) {
    reste += Math.min(dt, .05);
    while (reste >= 1 / 120) { sousPas(1 / 120); reste -= 1 / 120; }
  };
  // une chiquenaude : donne de l'élan à des points (le frémissement du bas de page)
  f.pousser = function (i, cote, dy, dz) { const B = f.b[cote]; B.py[i] -= dy; B.pz[i] -= dz; };
  // où en est la feuille : 1 devant, -1 derrière, 0 entre les deux
  f.cote = function () {
    let devant = 0, derriere = 0, haut = 0;
    for (const B of f.b) for (let i = 1; i <= N; i++) { if (B.y[i] <= 0) haut++; else if (B.cote[i] > 0) devant++; else derriere++; }
    if (derriere === 0 && haut === 0) return 1;
    // tournée : toute la partie longue de la feuille est derrière (le début reste enroulé sur le bord)
    // (ce qui compte comme « le début » dépend de l'arrondi du bord, pas du nombre de segments)
    for (const B of f.b) for (let i = NB + 1; i <= N; i++) if (s[i] >= 7 * R && (B.y[i] <= 0 || B.cote[i] > 0)) return 0;
    return -1;
  };
  f.copier = function () { return f.b.map((B) => ({ y: Array.from(B.y), z: Array.from(B.z), cote: Array.from(B.cote) })); };
  f.poser = function (etat) {
    f.b.forEach((B, c) => { B.y.set(etat[c].y); B.z.set(etat[c].z); B.py.set(etat[c].y); B.pz.set(etat[c].z); B.cote.set(etat[c].cote); });
  };
  return f;
}
