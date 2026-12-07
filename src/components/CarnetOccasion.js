"use client";
import { Fragment, memo, useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { CHEFS, CREDITS_PHOTOS, devinette } from "@/lib/carnetChefs";

// Le carnet d'occasion : la carte de l'occasion devenue un bloc-notes relié en tête, dont on tourne les pages.
// Page 1 : la carte (reçue en enfants, écrite par DecorOccasion) ; page 2 : l'invitation ; puis une page par chef de
// l'État (lib/carnetChefs.js), chacune avec la devinette du suivant ; enfin le mot de la fin et les crédits.
// Ce composant n'écrit que les pages : tout le mouvement (la feuille souple, le rouleau des pages tournées, les
// réponses) est dans lib/carnet/carnet.js, chargé après le rendu. Sans lui, la première page reste lisible seule.
// Le moteur change des classes et des attributs sur ces éléments : le composant ne doit donc JAMAIS dépendre d'un
// état, pour que React ne réécrive rien par-dessus (d'où memo, et aucune prop qui change).

// « 1er » avec son exposant
function Texte({ children }) {
  return String(children).split("1er").flatMap((bout, i) => (i ? [<Fragment key={i}>1<sup>er</sup>{bout}</Fragment>] : [bout]));
}

function Devinette({ i }) {
  const d = devinette(i);
  return (
    <div className="bn-devinette">
      <span>Devinette</span>
      <p><Texte>{d.question}</Texte></p>
      <div className="bn-choix-liste" role="group" aria-label="Votre réponse">
        {d.noms.map((n) => (
          <button key={n.nom} type="button" className="bn-choix" aria-label={n.nom} data-juste={n.juste ? "" : undefined}>
            {/* téléphone : l'initiale du prénom puis le nom de famille ; le prénom entier revient sur grand écran (bureau.css) */}
            <span className="bn-prenom" data-initiale={n.initiale}>{n.nom.slice(0, -n.pastille.length)}</span>{n.pastille}
          </button>
        ))}
      </div>
    </div>
  );
}

function CarnetOccasion({ id, nom, children }) {
  const racine = useRef(null);
  useEffect(() => {
    let carnet = null, parti = false;
    // hors période, la feuille de style cache le carnet (html:not([data-occasion])) : on ne charge rien
    if (!racine.current || getComputedStyle(racine.current).display === "none") return undefined;
    import("@/lib/carnet/carnet").then(({ creerCarnet }) => {
      if (!parti && racine.current) carnet = creerCarnet(racine.current);
    }).catch(() => { /* hors ligne au mauvais moment : le carnet reste sur sa première page */ });
    return () => { parti = true; if (carnet) carnet.detruire(); };
  }, []);

  return (
    <section ref={racine} className={`bn oc-${id}`} aria-label={`Carnet du ${nom}`}>
      <div className="bn-scene">
        <div className="bn-pile">
          <article className="bn-page bn-couverture est-visible">{children}</article>

          <article className="bn-page bn-interieur" aria-hidden="true">
            <small>Le tour des chefs de l’État</small>
            <h3 className="bn-invite">Et si on refaisait le tour des chefs de l’État de notre pays, de l’indépendance à aujourd’hui&nbsp;?</h3>
            <p>À chaque page, une devinette&nbsp;: touchez le nom qui vous semble juste, ou tournez la page pour le découvrir.</p>
            <Devinette i={0} />
          </article>

          {CHEFS.map((c, i) => (
            <article key={c.nom} className="bn-page bn-interieur" aria-hidden="true">
              <small><Texte>{`${c.annees} · ${c.titre}`}</Texte></small>
              <div className={c.citation ? "bn-fiche" : "bn-fiche bn-sans-citation"}>
                <div className="bn-photo">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={c.photo} alt={`Portrait de ${c.nom}`} width={480} height={600} loading="lazy" decoding="async" draggable={false} />
                </div>
                <div>
                  <h3>{c.nom}</h3>
                  <p className="bn-dates"><Texte>{c.dates}</Texte></p>
                  <p>{c.ligne}</p>
                </div>
              </div>
              {c.citation && <blockquote className="bn-citation" title={c.source}>«&nbsp;{c.citation}&nbsp;»</blockquote>}
              {i < CHEFS.length - 1 ? <Devinette i={i + 1} /> : (
                <div className="bn-devinette">
                  <span>Fin du tour</span>
                  <p>Le tour est fait&nbsp;: treize chefs de l’État en soixante-six ans.</p>
                </div>
              )}
            </article>
          ))}

          <article className="bn-page bn-interieur bn-derniere" aria-hidden="true">
            <small>Fin du carnet</small>
            <h3 className="bn-invite">Bonne fête de l’indépendance à toutes et à tous.</h3>
            <p className="bn-credits">{CREDITS_PHOTOS}</p>
          </article>

          <div className="bn-ombre" aria-hidden="true" />
          <div className="bn-rouleau" aria-hidden="true" hidden />
        </div>
        <button type="button" className="bn-prise" aria-label="Revenir à la page précédente" hidden />
      </div>

      {/* les flèches : montrées sur grand écran seulement (bureau.css) ; sur téléphone, le bloc et ses gestes */}
      <div className="bn-pied">
        <button type="button" className="bn-fleche" data-bn="avant" aria-label="Page précédente"><ChevronLeft size={18} aria-hidden /></button>
        <span className="bn-compte" data-bn="compte" />
        <button type="button" className="bn-fleche bn-suite" data-bn="apres" aria-label="Page suivante">
          <span data-bn="mot">Tourner la page</span><ChevronRight size={18} aria-hidden />
        </button>
      </div>
      <p className="bn-annonce" data-bn="annonce" aria-live="polite" />
    </section>
  );
}
export default memo(CarnetOccasion);
