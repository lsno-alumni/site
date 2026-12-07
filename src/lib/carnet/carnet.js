// Le carnet : un bloc relié en tête dont on tourne les pages avec le doigt.
// La page qu'on manipule est une feuille souple simulée (feuille.js). Elle est dessinée en petites cases, chacune
// posée dans l'espace d'après les deux bords de la feuille ; au repos il ne reste que les pages à plat et, au-dessus du
// bord haut, le rouleau des pages déjà tournées. Rien ne tourne en permanence.
import { creerFeuille } from "./feuille";

export function creerCarnet(racine) {
  const fin_ = new AbortController(), signal = fin_.signal;   // tout ce qui écoute s'arrête avec le carnet (detruire)
  let veille = null;
  const borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const el = (balise, classe) => { const e = document.createElement(balise); e.className = classe; return e; };
  const RAYON = 14;   // l'arrondi du bord haut, sur lequel s'enroulent les pages tournées

  const scene = racine.querySelector('.bn-scene');
  const pile = racine.querySelector('.bn-pile');
  const pages = Array.from(pile.children).filter((e) => e.classList.contains('bn-page'));
  const rouleau = pile.querySelector('.bn-rouleau');
  const ombre = pile.querySelector('.bn-ombre');
  const prise = racine.querySelector('.bn-prise');
  const avant = racine.querySelector('[data-bn="avant"]');
  const apres = racine.querySelector('[data-bn="apres"]');
  const mot = racine.querySelector('[data-bn="mot"]');
  const compte = racine.querySelector('[data-bn="compte"]');
  const annonce = racine.querySelector('[data-bn="annonce"]');
  const reduit = window.matchMedia('(prefers-reduced-motion: reduce)');

  let courant = 0;          // la page du dessus
  let v = null;             // la feuille en mouvement : { page, f, W, H, jeu, relief, doigt, main, geste, calme, duree, fremit, manuel }
  const reserve = new Map();  // les cases déjà fabriquées, par page : { conteneur, jeu, W, H, l }
  let toile = null;         // le calque où se peint l'ombrage de la feuille en mouvement
  let tournee = null;       // la forme d'une page tournée au repos, pour une hauteur de bloc donnée
  let raf = 0, dernier = 0, gestes = 0, minuterie = 0, enVue = false, detruit = false;

  // une courbe lisse qui passe par des points (le trajet de la main)
  function chemin(pts, q) {
    const n = pts.length - 1, x = Math.min(n - 1e-9, Math.max(0, q * n)), i = Math.floor(x), t = x - i;
    const P = (k) => pts[Math.min(n, Math.max(0, k))];
    const c = (a, b, d, e) => .5 * (2 * b + (-a + d) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (-a + 3 * b - 3 * d + e) * t * t * t);
    return [c(P(i - 1)[0], P(i)[0], P(i + 1)[0], P(i + 2)[0]), c(P(i - 1)[1], P(i)[1], P(i + 1)[1], P(i + 2)[1])];
  }
  const trajet = (H, sens) => (sens > 0
    ? [[.55 * H, .42 * H], [-.35 * H, .45 * H], [-.30 * H, -.25 * H], [.35 * H, -.30 * H]]     // par-dessus le bord, puis derrière
    : [[-.30 * H, -.30 * H], [-.40 * H, .40 * H], [.55 * H, .35 * H], [.9 * H, .12 * H]]);     // de derrière, par-dessus, puis devant

  // la forme d'une page tournée, obtenue en jouant le geste une fois, sans rien afficher
  function formeTournee(H) {
    if (tournee && Math.abs(tournee.H - H) < .5) return tournee;
    const f = creerFeuille(H, RAYON), N = f.N;
    const p = { i: N, y: H, z: 1, poids: [1, 1], force: .5 };
    const pts = [[H, 1], ...trajet(H, 1)];
    f.prises.push(p);
    for (let t = 0; t < .62; t += 1 / 60) { [p.y, p.z] = chemin(pts, t / .62); f.avancer(1 / 60); }
    f.prises.length = 0;
    for (let t = 0, calme = 0; t < 5 && calme < 20; t += 1 / 60) { f.avancer(1 / 60); calme = f.vitesse < .02 ? calme + 1 : 0; }
    tournee = { H, etat: f.copier(), l: f.l };
    return tournee;
  }

  // ---------- dessin ----------
  // La feuille est découpée en cases : des bandes horizontales (une par segment de la simulation), elles-mêmes
  // recoupées en colonnes. Chaque case porte son morceau de la page. Pendant le mouvement, seule la position des
  // cases change (rien n'est repeint) ; l'ombrage, lui, est peint à part sur un calque unique.
  const colonnes = (W) => Math.max(5, Math.min(12, Math.round(W / 64)));
  function fabriquerBandes(conteneur, l, s, W, H, page, nc) {
    conteneur.textContent = '';
    const cases = [], lc = W / nc;
    for (let k = 0; k < l.length; k++) {
      for (let j = 0; j < nc; j++) {
        const bande = el('div', 'bn-bande' + (j === 0 ? ' bn-bord-g' : '') + (j === nc - 1 ? ' bn-bord-d' : ''));
        bande.style.width = `${lc + (j < nc - 1 ? .7 : 0)}px`;
        bande.style.height = `${l[k] + .7}px`;
        const recto = el('div', 'bn-recto'), face = el('div', 'bn-verso');
        let teinte = null;
        if (page) {
          const copie = page.cloneNode(true);
          copie.classList.remove('est-visible');
          copie.classList.add('bn-copie');
          copie.removeAttribute('aria-hidden');
          copie.style.cssText = `left:${-j * lc}px;top:${-s[k]}px;width:${W}px;height:${H}px`;
          copie.querySelectorAll('img').forEach((img) => { img.decoding = 'sync'; img.loading = 'eager'; });
          recto.append(copie);
          face.style.backgroundPosition = `${-j * lc}px ${-s[k]}px`;
          bande.append(recto, face);
        } else {   // papier vierge, immobile (le rouleau) : sa teinte est posée une fois pour toutes
          recto.classList.add('bn-blanc');
          teinte = el('i', 'bn-teinte');
          bande.append(recto, face, teinte);
        }
        conteneur.append(bande);
        cases.push({ bande, face, teinte, verso: false, pret: false, cache: false, zi: '', z: 0 });
      }
    }
    return { cases, nc, lc };
  }
  // Pose chaque case à l'écran. Ses quatre coins sont pris sur la feuille (entre son bord gauche et son bord droit),
  // projetés en perspective, puis la case est déformée pour s'y ajuster exactement : deux cases voisines partagent
  // leurs coins, il n'y a donc jamais de jour entre elles, même quand la feuille se vrille. L'ordre d'empilement suit
  // la profondeur : ce qui est passé derrière le bloc se range sous la page visible, qui le cache.
  const RECUL = 2400;   // distance de l'œil, en pixels
  const teinteDe = (c) => (c >= 0 ? `rgba(255,255,255,${Math.min(.5, c).toFixed(3)})` : `rgba(0,0,0,${Math.min(.6, -c).toFixed(3)})`);
  function poserBandes(jeu, G, D, l, W, H, peinture) {
    const { cases, nc, lc } = jeu, nk = cases.length / nc, nj = nc + 1;
    const ox = W / 2, oy = .3 * H;
    const PX = new Float64Array((nk + 1) * nj), PY = new Float64Array((nk + 1) * nj), Y3 = new Float64Array((nk + 1) * nj), Z3 = new Float64Array((nk + 1) * nj);
    for (let k = 0; k <= nk; k++) {
      for (let j = 0; j <= nc; j++) {
        const u = j / nc, y = G.y[k] + (D.y[k] - G.y[k]) * u, z = G.z[k] + (D.z[k] - G.z[k]) * u, e = RECUL / (RECUL - z), i = k * nj + j;
        PX[i] = ox + (u * W - ox) * e; PY[i] = oy + (y - oy) * e; Y3[i] = y; Z3[i] = z;
      }
    }
    const T = new Float64Array(nk * nc);
    for (let k = 0; k < nk; k++) {
      const lh = l[k], uy = (D.y[k] - G.y[k]) / W, uz = (D.z[k] - G.z[k]) / W;
      for (let j = 0; j < nc; j++) {
        const b = cases[k * nc + j], a = k * nj + j, c = a + nj;
        const x0 = PX[a], y0 = PY[a], x1 = PX[a + 1], y1 = PY[a + 1], x2 = PX[c + 1], y2 = PY[c + 1], x3 = PX[c], y3 = PY[c];
        // le sens de chaque coin : tous du même signe, la case est vue de face (recto) ou de dos (verso) ; sinon elle
        // est vue par la tranche, tordue sur elle-même, et on ne la montre pas
        const c0 = (x1 - x0) * (y3 - y0) - (x3 - x0) * (y1 - y0), c1 = (x2 - x1) * (y0 - y1) - (x0 - x1) * (y2 - y1);
        const c2 = (x3 - x2) * (y1 - y2) - (x1 - x2) * (y3 - y2), c3 = (x0 - x3) * (y2 - y3) - (x2 - x3) * (y0 - y3);
        const aire = c0 + c2;
        const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
        const det = dx1 * dy2 - dy1 * dx2;
        const tordue = Math.min(c0, c1, c2, c3) < 0 && Math.max(c0, c1, c2, c3) > 0;
        const g = Math.abs(det) < 1e-6 ? 0 : (sx * dy2 - sy * dx2) / det, h = Math.abs(det) < 1e-6 ? 0 : (dx1 * sy - dy1 * sx) / det;
        // (une case dont la déformation s'emballe partirait hors de l'écran : on ne la montre pas non plus)
        if (tordue || Math.abs(aire) < 1.2 || Math.abs(det) < 1e-6 || 1 + g < .35 || 1 + h < .35 || 1 + g + h < .35) {
          if (!b.cache) { b.bande.style.transform = 'scale(0)'; b.cache = true; }
          T[k * nc + j] = NaN;
          continue;
        }
        b.cache = false;
        b.bande.style.transform = 'matrix3d(' + [
          (x1 - x0 + g * x1) / lc, (y1 - y0 + g * y1) / lc, 0, g / lc,
          (x3 - x0 + h * x3) / lh, (y3 - y0 + h * y3) / lh, 0, h / lh,
          0, 0, 1, 0,
          x0, y0, 0, 1].map((v) => v.toFixed(7)).join(',') + ')';
        const verso = aire < 0;
        if (b.verso !== verso || !b.pret) { b.face.style.display = verso ? '' : 'none'; b.pret = true; }   // le dos se pose par-dessus le recto
        b.verso = verso;
        b.z = Math.max(1, Math.min(3000, 1000 + Math.round((Z3[a] + Z3[a + 1] + Z3[c] + Z3[c + 1]) * 1.25)));
        const zi = String(b.z);
        if (zi !== b.zi) { b.bande.style.zIndex = zi; b.zi = zi; }
        // la lumière vient d'en haut et de face : une case à plat n'est pas touchée, une case qui se détourne s'assombrit
        const vy = (Y3[c] - Y3[a] + Y3[c + 1] - Y3[a + 1]) / (2 * lh), vz = (Z3[c] - Z3[a] + Z3[c + 1] - Z3[a + 1]) / (2 * lh);
        let ny = -vz, nz = vy;
        const nn = Math.hypot(uy * vz - uz * vy, ny, nz) || 1;
        ny /= nn; nz /= nn;
        const e = (verso ? -1 : 1) * (ny * -.42 + nz * .91);
        T[k * nc + j] = e >= .91 ? Math.min(.10, (e - .91) * 1.2) : verso ? -.03 - Math.min(.22, (.91 - e) * .20) : -Math.min(.32, (.91 - e) * .30);
      }
    }
    // la teinte de chaque case se fond dans celle de ses voisines : on la calcule aux coins, puis on dégrade
    const C = new Float64Array((nk + 1) * nj);
    for (let k = 0; k <= nk; k++) {
      for (let j = 0; j <= nc; j++) {
        let somme = 0, n = 0;
        for (let a = Math.max(0, k - 1); a <= Math.min(nk - 1, k); a++) for (let b = Math.max(0, j - 1); b <= Math.min(nc - 1, j); b++) {
          const t = T[a * nc + b];
          if (t === t) { somme += t; n++; }
        }
        C[k * nj + j] = n ? somme / n : 0;
      }
    }
    if (!peinture) {   // papier immobile : la teinte est un dégradé posé sur chaque case
      for (let k = 0; k < nk; k++) for (let j = 0; j < nc; j++) {
        const b = cases[k * nc + j], a = k * nj + j, c = a + nj;
        if (b.teinte && !b.cache) b.teinte.style.background = `linear-gradient(180deg, ${teinteDe((C[a] + C[a + 1]) / 2)}, ${teinteDe((C[c] + C[c + 1]) / 2)})`;
      }
      return;
    }
    // feuille en mouvement : l'ombrage est peint d'un trait sur le calque, du plus loin au plus proche — chaque case
    // efface d'abord ce qu'elle recouvre, puis pose sa teinte
    const { ctx, mx, mt, ratio, relief } = peinture;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.setTransform(ratio, 0, 0, ratio, mx * ratio, mt * ratio);
    const ordre = [];
    for (let i = 0; i < cases.length; i++) if (!cases[i].cache) ordre.push(i);
    ordre.sort((a, b) => cases[a].z - cases[b].z || a - b);
    let coupe = false;
    for (const i of ordre) {
      const k = Math.floor(i / nc), j = i - k * nc, a = k * nj + j, c = a + nj;
      // derrière le bloc, seul ce qui dépasse au-dessus du bord haut se voit
      if (cases[i].z < 1000) { if (!coupe) { ctx.save(); ctx.beginPath(); ctx.rect(-mx, -mt, W + 2 * mx, mt); ctx.clip(); coupe = true; } }
      else if (coupe) { ctx.restore(); coupe = false; }
      const qx = [PX[a], PX[a + 1], PX[c + 1], PX[c]], qy = [PY[a], PY[a + 1], PY[c + 1], PY[c]];
      const cx = (qx[0] + qx[1] + qx[2] + qx[3]) / 4, cy = (qy[0] + qy[1] + qy[2] + qy[3]) / 4;
      ctx.beginPath();
      for (let p = 0; p < 4; p++) {   // un rien plus large que la case, pour ne laisser aucun filet entre voisines
        const d = Math.hypot(qx[p] - cx, qy[p] - cy) || 1, x = qx[p] + (qx[p] - cx) / d * .8, y = qy[p] + (qy[p] - cy) / d * .8;
        if (p) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.closePath();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = '#000';
      ctx.fill();
      // la teinte varie d'un coin à l'autre de la case : on la rend par un dégradé orienté dans le sens où elle change
      // le plus, ce qui la raccorde à celle des cases voisines, en hauteur comme en largeur
      const t0 = C[a] * relief, t1 = C[a + 1] * relief, t2 = C[c + 1] * relief, t3 = C[c] * relief;
      if (Math.max(Math.abs(t0), Math.abs(t1), Math.abs(t2), Math.abs(t3)) < .004) continue;
      const moy = (t0 + t1 + t2 + t3) / 4, du = (t1 + t2 - t0 - t3) / 2, dv = (t2 + t3 - t0 - t1) / 2;
      const ux = (qx[1] - qx[0] + qx[2] - qx[3]) / 2, uy2 = (qy[1] - qy[0] + qy[2] - qy[3]) / 2, vx = (qx[3] - qx[0] + qx[2] - qx[1]) / 2, vy2 = (qy[3] - qy[0] + qy[2] - qy[1]) / 2;
      const dj = ux * vy2 - uy2 * vx;
      let gx = 0, gy = 0;
      if (Math.abs(dj) > 1e-6) { gx = (du * vy2 - dv * uy2) / dj; gy = (dv * ux - du * vx) / dj; }
      const gn = Math.hypot(gx, gy);
      ctx.globalCompositeOperation = 'source-over';
      if (gn < 1e-5) ctx.fillStyle = teinteDe(moy);
      else {
        let portee = 0;
        for (let p = 0; p < 4; p++) portee = Math.max(portee, Math.abs((qx[p] - cx) * gx + (qy[p] - cy) * gy) / gn);
        portee += 1;
        const degrade = ctx.createLinearGradient(cx - gx / gn * portee, cy - gy / gn * portee, cx + gx / gn * portee, cy + gy / gn * portee);
        degrade.addColorStop(0, teinteDe(moy - gn * portee));
        degrade.addColorStop(1, teinteDe(moy + gn * portee));
        ctx.fillStyle = degrade;
      }
      ctx.fill();
    }
    if (coupe) ctx.restore();
    ctx.globalCompositeOperation = 'source-over';
  }
  // le calque de l'ombrage : il déborde du bloc, car la feuille en vol passe au-dessus et sur les côtés
  function tendreToile(W, H) {
    if (!toile) { const c = el('canvas', 'bn-lumiere'); c.setAttribute('aria-hidden', 'true'); pile.append(c); toile = { c, ctx: c.getContext('2d'), pour: '' }; }
    const mx = Math.ceil(.5 * W * .6 * H / (RECUL - .6 * H)) + 8, mt = Math.round(.66 * H) + 12, mb = Math.round(.12 * H) + 12, ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    if (toile.pour !== `${W}x${H}x${ratio}`) {
      toile.c.width = Math.round((W + 2 * mx) * ratio); toile.c.height = Math.round((H + mt + mb) * ratio);
      toile.c.style.cssText = `left:${-mx}px;top:${-mt}px;width:${W + 2 * mx}px;height:${H + mt + mb}px`;
      toile.pour = `${W}x${H}x${ratio}`;
    }
    toile.c.hidden = false;
    return { ctx: toile.ctx, mx, mt, ratio, relief: parseFloat(getComputedStyle(racine).getPropertyValue('--bn-relief')) || 1 };
  }
  // Les cases d'une page sont fabriquées d'avance et rangées à plat SOUS la page visible : quand le doigt arrive,
  // tout est déjà prêt, il ne reste qu'à les déplacer. On garde celles de la page du dessus et de la dernière tournée.
  function preparer(page, W, H) {
    let j = reserve.get(page);
    if (j && j.W === W && j.H === H) return j;
    if (j) j.conteneur.remove();
    const f = creerFeuille(H, RAYON), conteneur = el('div', 'bn-vol');
    conteneur.setAttribute('aria-hidden', 'true');
    conteneur.style.zIndex = '1';
    pile.append(conteneur);
    j = { conteneur, W, H, l: f.l, jeu: fabriquerBandes(conteneur, f.l, f.s, W, H, pages[page], colonnes(W)), plat: { y: f.s, z: f.s.map(() => f.Z0) } };
    poserBandes(j.jeu, j.plat, j.plat, j.l, W, H, null);
    reserve.set(page, j);
    return j;
  }
  function ranger(j) { j.conteneur.style.zIndex = '1'; poserBandes(j.jeu, j.plat, j.plat, j.l, j.W, j.H, null); }
  function reserver() {
    if (detruit || v || !enVue || reduit.matches) return;
    const r = pile.getBoundingClientRect();
    for (const [page, j] of reserve) if (page !== courant && page !== courant - 1) { j.conteneur.remove(); reserve.delete(page); }
    pages.slice(courant, courant + 3).forEach((p) => p.querySelectorAll('img[loading="lazy"]').forEach((img) => { img.loading = 'eager'; }));   // les photos des pages qui viennent
    if (courant < pages.length - 1) preparer(courant, r.width, r.height);
    if (courant > 0) preparer(courant - 1, r.width, r.height);
  }
  const auCalme = (quoi) => (window.requestIdleCallback ? window.requestIdleCallback(quoi, { timeout: 600 }) : window.setTimeout(quoi, 120));
  function dessiner() {
    const f = v.f, G = f.b[0], D = f.b[1];
    poserBandes(v.jeu.jeu, G, D, f.l, v.W, v.H, v.peinture);
    // l'ombre de la feuille sur la page du dessous : là où elle est décollée du bloc, plus dense quand elle est haute
    const pts = [];
    for (let i = 1; i <= f.N; i++) {
      const y = (G.y[i] + D.y[i]) / 2, z = (G.z[i] + D.z[i]) / 2;
      if (G.cote[i] > 0 && y > 0 && y < v.H + 30 && z > 2) pts.push([y + 3 + z * .10, Math.min(.30, .04 + z / 320)]);
    }
    if (!pts.length) ombre.style.background = '';
    else {
      pts.sort((a, b) => a[0] - b[0]);
      const arrets = [`rgba(0,0,0,0) ${(pts[0][0] - 22).toFixed(1)}px`];
      for (const [y, a] of pts) arrets.push(`rgba(0,0,0,${a.toFixed(3)}) ${y.toFixed(1)}px`);
      arrets.push(`rgba(0,0,0,0) ${(pts[pts.length - 1][0] + 30).toFixed(1)}px`);
      ombre.style.background = `linear-gradient(180deg, ${arrets.join(', ')})`;
    }
  }
  // le rouleau des pages déjà tournées, au-dessus du bord haut : des bandes de papier vierge, immobiles
  function majRouleau() {
    const tournees = v ? v.page : courant;
    if (!tournees) { rouleau.hidden = true; return; }
    const r = pile.getBoundingClientRect();
    const forme = formeTournee(r.height);
    if (rouleau.dataset.pour !== `${Math.round(r.width)}x${Math.round(r.height)}`) {
      const [G, D] = forme.etat;
      let fin = 0;
      while (fin < forme.l.length && Math.min(G.y[fin], D.y[fin]) < 14) fin++;
      // un rien en retrait de la feuille qui viendra s'y poser
      const recule = (B) => ({ y: B.y.map((y) => y * .93), z: B.z.map((z) => z * .93 - .6) });
      poserBandes(fabriquerBandes(rouleau, forme.l.slice(0, fin), [], r.width, r.height, null, 1), recule(G), recule(D), forme.l, r.width, r.height);
      rouleau.append(el('div', 'bn-rouleau-ombre'), el('div', 'bn-rouleau-contact'));
      rouleau.style.setProperty('--bn-rouleau', `${(RAYON * .93).toFixed(1)}px`);
      rouleau.dataset.pour = `${Math.round(r.width)}x${Math.round(r.height)}`;
    }
    rouleau.hidden = false;
  }

  function etat() {
    const visible = v ? v.page + 1 : courant;
    pages.forEach((page, i) => {
      page.classList.toggle('est-visible', i === visible);
      page.setAttribute('aria-hidden', String(i !== courant));
    });
    racine.classList.toggle('en-vol', !!v);
    racine.dataset.reste = String(Math.min(2, pages.length - 1 - visible));
    avant.disabled = courant === 0;
    apres.disabled = courant === pages.length - 1;
    prise.hidden = courant === 0;
    mot.hidden = courant !== 0;
    compte.textContent = `${courant + 1} / ${pages.length}`;
    majRouleau();
  }

  // ---------- la feuille en mouvement ----------
  function decoller(page, depuis) {
    const r = pile.getBoundingClientRect();
    const f = creerFeuille(r.height, RAYON);
    if (depuis === 'derriere') f.poser(formeTournee(r.height).etat);
    const jeu = preparer(page, r.width, r.height);
    jeu.conteneur.style.zIndex = '';   // ses cases se mêlent maintenant aux pages, selon leur profondeur
    v = { page, f, W: r.width, H: r.height, jeu, peinture: tendreToile(r.width, r.height), doigt: null, main: null, geste: null, calme: 0, duree: 0 };
    etat();
    dessiner();
    cancelAnimationFrame(raf);
    dernier = performance.now();
    raf = requestAnimationFrame(boucle);
  }
  function atterrir(cote) {
    cancelAnimationFrame(raf);
    const avantVol = courant;
    courant = cote < 0 ? v.page + 1 : v.page;
    ranger(v.jeu);
    toile.ctx.setTransform(1, 0, 0, 1, 0, 0);
    toile.ctx.clearRect(0, 0, toile.c.width, toile.c.height);
    toile.c.hidden = true;
    v = null;
    ombre.style.background = '';
    etat();
    if (courant !== avantVol) annonce.textContent = `Page ${courant + 1} sur ${pages.length}`;
    programmerFremissement(6500);
    auCalme(reserver);
  }
  // la main qui emporte le bas de la page : par-dessus le bord (sens 1) ou de derrière vers l'avant (sens -1)
  function emporter(sens) {
    const f = v.f, N = f.N;
    const depart = [0, 1].map((c) => [f.b[c].y[N], f.b[c].z[N]]);
    let pts = trajet(v.H, sens);
    if (sens > 0 && depart[0][0] < .62 * v.H) pts = pts.slice(1);   // la page est déjà levée
    const prises = [0, 1].map((c) => ({ i: N, y: depart[c][0], z: depart[c][1], poids: c ? [0, 1] : [1, 0], force: 0 }));
    f.prises.push(...prises);
    v.main = { prises, chemins: depart.map((d) => [d, ...pts]), q: 0, duree: sens > 0 ? .62 : .68, auto: 1 };
    v.fremit = false;
  }
  function avancerMain(dt) {
    const m = v.main;
    if (m.auto) m.q = borne(m.q + m.auto * dt / m.duree);
    m.prises.forEach((p, c) => {
      const q = borne(m.q * 1.06 - (c ? 0 : .06));   // le bord droit mène un peu : la page se vrille en tournant
      [p.y, p.z] = chemin(m.chemins[c], q < .5 ? 2 * q * q : 1 - 2 * (1 - q) * (1 - q));
      p.force = Math.min(.5, p.force + dt * 6);
    });
    if ((m.auto > 0 && m.q >= 1) || (m.auto < 0 && m.q <= 0)) {
      v.f.prises = v.f.prises.filter((p) => !m.prises.includes(p));
      v.main = null;
      v.duree = 0;
    }
  }
  // une image : la main et le doigt agissent, la feuille avance, on la dessine ; renvoie false quand elle s'est posée
  function image(dt) {
    if (v.main) avancerMain(dt);
    if (v.doigt && v.doigt.lache) {
      v.doigt.force *= .7;
      if (v.doigt.force < .02) { v.f.prises = v.f.prises.filter((p) => p !== v.doigt); v.doigt = null; }
    }
    v.f.avancer(dt);
    dessiner();
    if (v.doigt || v.main) { v.duree = 0; v.calme = 0; return true; }
    const cote = v.f.cote();
    // devant, on attend que la page soit immobile ; passée derrière, elle ne se voit plus : son rouleau prend le relais
    v.calme = cote > 0 && v.f.vitesseVue < .06 ? v.calme + 1 : cote < 0 && v.f.vitesseVue < .5 ? v.calme + 2 : 0;
    v.duree += dt;
    if (v.calme > 6) { atterrir(cote); return false; }
    if (v.duree > 2.8) { atterrir(cote || (v.f.b[0].cote[v.f.N] < 0 ? -1 : 1)); return false; }
    return true;
  }
  function boucle(t) {
    if (!v || v.manuel) return;
    const dt = Math.min(.05, (t - dernier) / 1000);
    dernier = t;
    if (image(dt)) raf = requestAnimationFrame(boucle);
  }

  // ---------- tourner sans tirer : flèches, clavier, simple toucher ----------
  function sauter(n) {   // sans mouvement
    courant = borne(n, 0, pages.length - 1);
    etat();
    annonce.textContent = `Page ${courant + 1} sur ${pages.length}`;
  }
  function liberer() {   // une feuille qui frémit ou retombe cède la place
    if (!v) return true;
    if (v.main || v.doigt) return false;
    atterrir(v.f.cote() || 1);
    return true;
  }
  // la page que l'on voit sur le dessus du bloc, même pendant qu'une feuille libre frémit ou finit de se poser
  const dessus = () => (!v ? courant : v.f.cote() < 0 ? v.page + 1 : v.page);
  // le point visé tombe-t-il sur un des noms à toucher de cette page ? (mesuré sur la page elle-même : pendant qu'une
  // feuille frémit, c'est la page du dessous qui reçoit le pointeur, et ce n'est pas elle que l'on voit)
  function surChoix(x, y) {
    const p = pages[dessus()];
    if (!p) return false;
    for (const b of p.querySelectorAll('.bn-choix')) { const r = b.getBoundingClientRect(); if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return true; }
    return false;
  }
  function suivante() {
    if (!liberer() || courant >= pages.length - 1) return;
    gestes++;
    if (reduit.matches) return sauter(courant + 1);
    decoller(courant, 'devant');
    emporter(1);
  }
  function precedente() {
    if (!liberer() || courant === 0) return;
    gestes++;
    if (reduit.matches) return sauter(courant - 1);
    decoller(courant - 1, 'derriere');
    emporter(-1);
  }
  apres.addEventListener('click', suivante, { signal });
  avant.addEventListener('click', precedente, { signal });
  racine.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); suivante(); }
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); precedente(); }
  }, { signal });

  // ---------- le doigt ----------
  // prendre la feuille du dessus au point touché (coordonnées dans le bloc)
  function prendre(x, y) {
    if (v && (v.main || v.doigt)) return false;
    // une page qui finissait de se poser (ramenée devant, ou déjà passée par-dessus le bord) cède la place
    if (v) { const c = v.f.cote(); if (v.page !== courant || c < 0) atterrir(c || 1); }
    if (courant >= pages.length - 1) return false;
    if (!v) decoller(courant, 'devant');
    const f = v.f, G = f.b[0], D = f.b[1];
    let i = 4, mieux = Infinity;
    for (let k = 4; k <= f.N; k++) { const e = Math.abs((G.y[k] + D.y[k]) / 2 - y); if (e < mieux) { mieux = e; i = k; } }
    v.doigt = { i, y: (G.y[i] + D.y[i]) / 2, z: (G.z[i] + D.z[i]) / 2, poids: [0, 0], force: .6, lache: false };
    v.geste = { decal: v.doigt.y - y, u: borne(x / v.W), x0: x, d: 0 };
    v.fremit = false;
    f.prises.push(v.doigt);
    tirer(x, y);
    return true;
  }
  // le point pris suit le doigt : il monte avec lui et se décolle du bloc ; pris par un coin, ce coin seul est tenu
  function tirer(x, y) {
    const g = v.geste, p = v.doigt, long = v.f.s[p.i];
    let yf = Math.min(y + g.decal, long);
    const d = long - yf;
    const corde = long * (1 - .55 * Math.min(1, d / long));
    yf = Math.max(yf, -.98 * corde);
    p.y = yf;
    p.z = v.f.Z0 + Math.sqrt(Math.max(0, corde * corde - yf * yf));
    const u = borne(g.u + (x - g.x0) / v.W);
    p.poids[1] = Math.pow(borne((u - .15) / .5), 1.5);
    p.poids[0] = Math.pow(borne((.85 - u) / .5), 1.5);
    g.d = d;
  }
  function lacher(vitesse) {   // vitesse du doigt vers le haut, en px par ms
    const g = v.geste, long = v.f.s[v.doigt.i];
    v.doigt.lache = true;
    gestes++;
    // montée d'un bon quart, ou lancée d'un coup sec : la main finit le geste ; sinon la page retombe d'elle-même
    if (g.d > Math.max(50, .28 * long) || (g.d > 20 && vitesse > .5)) emporter(1);
  }
  // reprendre la dernière page tournée par son rouleau : le doigt qui descend la ramène, celui qui remonte la rend
  function reprendre() {
    if (v || courant === 0) return false;
    decoller(courant - 1, 'derriere');
    emporter(-1);
    v.main.auto = 0;
    return true;
  }

  // ---------- la devinette : on touche un nom ; le bon fait tourner la page ----------
  function repondre(bouton) {
    const liste = bouton.closest('.bn-choix-liste'), page = pages.indexOf(bouton.closest('.bn-page'));
    if (page !== courant || liste.dataset.trouve || !liberer()) return;
    gestes++;
    const juste = bouton.hasAttribute('data-juste');
    bouton.classList.add(juste ? 'est-juste' : 'est-faux');
    if (juste) {
      liste.dataset.trouve = '1';
      liste.querySelectorAll('.bn-choix').forEach((b) => { b.disabled = true; });
      annonce.textContent = `Bonne réponse : ${bouton.textContent.trim()}. La page se tourne.`;
      window.setTimeout(() => { if (!detruit && courant === page && !v) suivante(); }, 750);
    } else {
      bouton.disabled = true;
      annonce.textContent = `Ce n'est pas ${bouton.textContent.trim()}. Essayez un autre nom.`;
    }
    // les cases préparées de cette page montraient l'ancien état : elles seront refaites
    const j = reserve.get(page);
    if (j) { j.conteneur.remove(); reserve.delete(page); }
  }

  let g0 = null, avaleClic = false;
  const zoneDe = (cible) => (cible.closest && cible.closest('.bn-prise') ? 'rouleau' : 'feuille');
  function debut(x, y, cible) {
    g0 = null;
    if (reduit.matches || (v && (v.main || v.doigt))) return;
    if (surChoix(x, y)) return;   // un geste parti d'un des noms à toucher ne lève pas la page
    g0 = { x0: x, y0: y, zone: zoneDe(cible), pris: false, abandon: false, y: y, t: performance.now(), vit: 0 };
    if (!v) reserver();   // le doigt est posé : les cases de la page sont prêtes avant qu'il ne bouge
  }
  // renvoie true quand le geste appartient au carnet (la page du site ne doit alors pas défiler)
  function bouger(x, y) {
    if (!g0 || g0.abandon) return false;
    const r = pile.getBoundingClientRect();
    if (!g0.pris) {
      const dx = x - g0.x0, dy = y - g0.y0;
      if (Math.hypot(dx, dy) < 6) return false;
      const vertical = Math.abs(dy) > Math.abs(dx) * .5;
      const bon = g0.zone === 'rouleau'
        ? vertical && dy > 0 && reprendre()
        : vertical && dy < 0 && courant < pages.length - 1 && prendre(g0.x0 - r.left, g0.y0 - r.top);
      if (!bon) { g0.abandon = true; return false; }
      g0.pris = true;
      window.clearTimeout(minuterie);
    }
    const t = performance.now();
    if (t > g0.t) g0.vit = .6 * g0.vit + .4 * (g0.y - y) / (t - g0.t);
    g0.y = y; g0.t = t;
    if (g0.zone === 'rouleau') { if (v && v.main) v.main.q = borne(.14 + (y - g0.y0) / (.5 * v.H)); }
    else if (v && v.doigt) tirer(x - r.left, y - r.top);
    return true;
  }
  function fin() {
    if (!g0) return false;
    const pris = g0.pris;
    if (pris && v) {
      if (g0.zone === 'rouleau') { if (v.main) { v.main.auto = v.main.q > .42 ? 1 : -1; gestes++; } }
      else if (v.doigt) lacher(g0.vit);
    }
    g0 = null;
    return pris;
  }
  // souris et stylet
  scene.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' || e.button !== 0) return;
    debut(e.clientX, e.clientY, e.target);
    if (!g0) return;
    const suivre = (ev) => { if (bouger(ev.clientX, ev.clientY)) ev.preventDefault(); };
    const finir = () => {
      window.removeEventListener('pointermove', suivre);
      window.removeEventListener('pointerup', finir);
      window.removeEventListener('pointercancel', finir);
      if (fin()) { avaleClic = true; window.setTimeout(() => { avaleClic = false; }, 60); }
    };
    window.addEventListener('pointermove', suivre, { signal });
    window.addEventListener('pointerup', finir, { signal });
    window.addEventListener('pointercancel', finir, { signal });
  }, { signal });
  // doigt : le carnet ne retient que les gestes qui lèvent la page (ou qui tirent le rouleau vers le bas) ;
  // tout autre glissement reste le défilement normal de la page du site
  scene.addEventListener('touchstart', (e) => { if (e.touches.length === 1) debut(e.touches[0].clientX, e.touches[0].clientY, e.target); else g0 = null; }, { passive: true, signal });
  scene.addEventListener('touchmove', (e) => { if (g0 && bouger(e.touches[0].clientX, e.touches[0].clientY) && e.cancelable) e.preventDefault(); }, { passive: false, signal });
  scene.addEventListener('touchend', fin, { signal });
  scene.addEventListener('touchcancel', fin, { signal });
  // un simple toucher tourne la page ; sur le rouleau, il ramène la précédente
  scene.addEventListener('click', (e) => {
    if (avaleClic) { avaleClic = false; return; }
    // une page qui frémit ou finit de se poser est d'abord reposée : le toucher vise ce qu'on voit, pas la page du dessous
    let cible = e.target;
    if (v && !v.main && !v.doigt && e.detail > 0) { liberer(); cible = document.elementFromPoint(e.clientX, e.clientY) || cible; }
    const choix = cible.closest('.bn-choix');
    if (choix) { repondre(choix); return; }
    if (cible.closest('.bn-choix-liste')) return;
    if (zoneDe(cible) === 'rouleau') precedente(); else if (cible.closest('.bn-pile')) suivante();
  }, { signal });

  // ---------- le frémissement : de temps en temps, le bas de la page se soulève d'un souffle ----------
  function fremir() {
    if (v || !enVue || document.hidden || reduit.matches || courant >= pages.length - 1 || gestes >= 2 || racine.contains(document.activeElement)) return;
    decoller(courant, 'devant');
    v.fremit = true;
    const f = v.f, N = f.N;
    const souffle = (force) => { for (let i = N - 5; i <= N; i++) { const a = (i - (N - 6)) / 6; f.pousser(i, 1, 0, force * a); f.pousser(i, 0, 0, force * .5 * a); } };
    souffle(2.6);
    window.setTimeout(() => { if (v && v.f === f && v.fremit) souffle(1.5); }, 210);
  }
  function programmerFremissement(delai) {
    window.clearTimeout(minuterie);
    if (gestes >= 2) return;
    minuterie = window.setTimeout(() => { fremir(); if (!v || v.fremit) programmerFremissement(6500); }, delai);
  }
  if ('IntersectionObserver' in window) {
    veille = new IntersectionObserver((vus) => {
      enVue = vus[0].isIntersecting;
      if (enVue) { programmerFremissement(900); auCalme(reserver); } else window.clearTimeout(minuterie);
    }, { threshold: .6 });
    veille.observe(pile);
  }
  window.addEventListener('resize', () => {
    if (v && !v.doigt && !v.main) atterrir(v.f.cote() || 1);
    rouleau.dataset.pour = '';
    if (!v) { for (const j of reserve.values()) j.conteneur.remove(); reserve.clear(); majRouleau(); auCalme(reserver); }
  }, { signal });

  etat();
  // pour les contrôles : jouer la feuille image par image, sans horloge
  const pasApas = (secondes, parImage) => { v.manuel = true; cancelAnimationFrame(raf); for (let t = 0; v && t < secondes; t += 1 / 60) { if (parImage) parImage(t); if (!image(1 / 60)) break; } };
  // tout arrêter et rendre la page comme on l'a trouvée (le composant est retiré, ou monté deux fois en développement)
  function detruire() {
    detruit = true;
    fin_.abort();
    if (veille) veille.disconnect();
    window.clearTimeout(minuterie);
    cancelAnimationFrame(raf);
    v = null;
    for (const j of reserve.values()) j.conteneur.remove();
    reserve.clear();
    if (toile) toile.c.remove();
    rouleau.textContent = ''; rouleau.hidden = true; rouleau.dataset.pour = '';
    ombre.style.background = '';
    courant = 0;
    pages.forEach((page, i) => { page.classList.toggle('est-visible', i === 0); page.setAttribute('aria-hidden', String(i !== 0)); });
    racine.classList.remove('en-vol');
  }
  return {
    suivante, precedente, detruire,
    page: () => courant,
    enVol: () => !!v,
    essai: {
      // le doigt posé à (u, hauteur) en fractions du bloc monte de d pixels et tient
      tenir(u, hauteur, d, secondes = .7) { liberer(); const r = pile.getBoundingClientRect(); window.clearTimeout(minuterie); prendre(u * r.width, hauteur * r.height); pasApas(secondes, (t) => tirer(u * r.width, hauteur * r.height - d * Math.min(1, t / .3))); },
      tourner(secondes) { liberer(); window.clearTimeout(minuterie); decoller(courant, 'devant'); emporter(1); pasApas(secondes); },
      ramener(secondes) { liberer(); window.clearTimeout(minuterie); decoller(courant - 1, 'derriere'); emporter(-1); pasApas(secondes); },
      fremir(secondes) { liberer(); enVue = true; gestes = 0; fremir(); pasApas(secondes); },
      finir() { if (v) pasApas(6); },
      aller(n) { liberer(); sauter(n); },
      noeuds() { return v ? { H: v.H, W: v.W, g: [Array.from(v.f.b[0].y), Array.from(v.f.b[0].z)], d: [Array.from(v.f.b[1].y), Array.from(v.f.b[1].z)] } : null; },
    },
  };
}
