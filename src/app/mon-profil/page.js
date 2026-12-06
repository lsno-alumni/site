"use client";

import { useEffect, useState } from "react";
import { texteErreur } from "@/lib/erreurs";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as memoire from "@/lib/memoire";
import { deconnecter as fermerSession } from "@/lib/appareil";
import TabBar from "@/components/TabBar";
import GlisserRafraichir from "@/components/GlisserRafraichir";
import Photo from "./Photo";
import ChoixTheme from "@/components/ChoixTheme";
import Parcours from "./Parcours";
import DemandesRecues from "./DemandesRecues";
import RetourDynamique from "@/components/RetourDynamique";
import Sommaire from "@/components/Sommaire";
import { RestaurerDefilement, AllerAAncre } from "@/components/SuiviNavigation";
import Notifications from "@/components/Notifications";
import DoubleAuth from "@/components/DoubleAuth";
import ChangerEmail from "./ChangerEmail";
import { SqueletteEnTeteListe, SqueletteFormulaire } from "@/components/Squelettes";
import { creerClientNavigateur } from "@/lib/supabase/client";
import { Mail, Handshake, ChevronDown, Eye } from "lucide-react";
import { IconeLinkedin, IconeWhatsApp } from "@/components/Marques";
import { SITUATIONS, SUJETS_CADETS, DOMAINES, THEMES_CONSEIL, estEncoreEleve, tauxCompletion, manquesCompletion } from "@/lib/donnees";
import ChoixPays from "@/components/ChoixPays";
import Blocages from "@/components/Blocages";

const VISIBILITES = [
  { cle: "membres", nom: "Membres" },
  { cle: "demande", nom: "Demande" },
  { cle: "masque", nom: "Masqué" },
];

// chapitres de la page (sommaire collant)
const CHAPITRES = [
  { id: "ch-identite", nom: "Mon identité" },
  { id: "ch-transmets", nom: "Ce que je transmets" },
  { id: "ch-contacts", nom: "Mes contacts" },
  { id: "ch-compte", nom: "Mon compte" },
];

// les champs que le bouton Enregistrer envoie (les push_* et la photo
// s'enregistrent d'eux-mêmes) : c'est sur eux qu'on détecte une modification
const EMPREINTE_HORS = ["id", "promotions", "statut_compte", "photo_url", "refuse_le", "role",
  "push_mes_demandes", "push_reseau", "push_offres", "push_annonces", "push_reseau_portee"];
const empreinte = (p) => JSON.stringify(Object.fromEntries(Object.entries(p ?? {}).filter(([k]) => !EMPREINTE_HORS.includes(k))));

const CONTACTS = [
  { cle: "whatsapp_visi", valeur: "whatsapp", Ico: IconeWhatsApp, nom: "WhatsApp", exemple: "WhatsApp : +226 70 00 00 00" },
  { cle: "email_visi", valeur: "email_contact", Ico: Mail, nom: "Email", exemple: "Email de contact" },
  { cle: "linkedin_visi", valeur: "linkedin", Ico: IconeLinkedin, nom: "LinkedIn", exemple: "LinkedIn : lien ou pseudo" },
];

export default function MonProfil() {
  const routeur = useRouter();
  const supabase = creerClientNavigateur();
  // mémoire d'onglet (src/lib/memoire.js) : le profil s'affiche tout de suite
  // au retour sur la page, le rechargement se fait derrière
  const [profil, setProfil] = useState(() => memoire.lire("profil.moi") ?? null);
  const [toast, setToast] = useState("");
  const [sujetLibre, setSujetLibre] = useState("");
  const [enregistre, setEnregistre] = useState(() => memoire.lire("profil.enregistre") ?? null);   // empreinte du dernier état enregistré
  const modifie = profil !== null && enregistre !== null && empreinte(profil) !== enregistre;

  // quitter la page avec des modifications non enregistrées : le navigateur demande confirmation
  useEffect(() => {
    if (!modifie) return;
    const garde = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", garde);
    return () => window.removeEventListener("beforeunload", garde);
  }, [modifie]);

  const charger = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return routeur.push("/connexion");
    const { data } = await supabase
      .from("profiles")
      .select("id, prenom, nom, role, situation, statut_titre, conseil, conseil_theme, histoire, ville, pays, domaine, domaine_precision, repond_cadets, sujets_cadets, statut_compte, refuse_le, whatsapp_visi, email_visi, linkedin_visi, photo_url, push_mes_demandes, push_reseau, push_offres, push_annonces, push_messages, push_fil, push_reseau_portee, promotions(numero)")
      .eq("id", user.id)
      .maybeSingle();
    // les valeurs de contact ne sont lisibles que via cette fonction
    const { data: contacts } = await supabase.rpc("mes_contacts");
    const charge = {
      ...data,
      whatsapp: contacts?.whatsapp ?? "",
      email_contact: contacts?.email ?? "",
      linkedin: contacts?.linkedin ?? "",
    };
    setEnregistre(empreinte(charge));
    // si l'on a déjà commencé à modifier (données venues de la mémoire
    // d'onglet), le rechargement ne doit pas écraser la saisie en cours
    setProfil((courant) => (courant && enregistre !== null && empreinte(courant) !== enregistre ? courant : charge));
  };
  useEffect(() => { charger(); }, []); // eslint-disable-line react-hooks/exhaustive-deps, react-hooks/set-state-in-effect
  useEffect(() => { if (profil && !modifie) memoire.ecrire("profil.moi", profil); }, [profil, modifie]);
  useEffect(() => { memoire.ecrire("profil.enregistre", enregistre); }, [enregistre]);

  const majChamp = (champ) => (e) => setProfil({ ...profil, [champ]: e.target.value });

  const sujets = profil?.sujets_cadets ?? [];
  const basculeSujet = (s) => {
    const apres = sujets.includes(s) ? sujets.filter((x) => x !== s) : [...sujets, s];
    if (apres.length > 8) {
      setToast("8 sujets maximum."); setTimeout(() => setToast(""), 2500);
      return;
    }
    setProfil({ ...profil, sujets_cadets: apres });
  };
  const ajouteSujetLibre = () => {
    const s = sujetLibre.trim().slice(0, 40);
    if (!s) return;
    setSujetLibre("");
    if (!sujets.includes(s)) basculeSujet(s);
  };

  const enregistrer = async () => {
    // push_* : Notifications.js les enregistre lui-même, DIRECTEMENT à chaque
    // changement (comme photo_url via PhotoProfil). Les garder dans `profil`
    // ici les rend disponibles au composant, mais ce bouton n'en envoie jamais
    // la valeur : elle date du CHARGEMENT de la page, donc écraserait un choix
    // que Notifications vient d'enregistrer avec la valeur d'AVANT ce choix.
    // Bug vécu le 02/08 : choisir « Le réseau » puis cliquer Enregistrer
    // ramenait l'ancienne portée dès qu'on quittait la page et qu'on revenait.
    const { id, promotions, statut_compte, photo_url,
            push_mes_demandes, push_reseau, push_offres, push_annonces, push_reseau_portee,
            ...champs } = profil;
    // thème vide ou seulement des espaces (« Autre » non rempli) → Général (null)
    champs.conseil_theme = (champs.conseil_theme ?? "").trim() || null;
    // Les retours à la ligne À L'INTÉRIEUR du conseil et du récit sont voulus par
    // l'auteur et désormais affichés ; ceux du DÉBUT et de la FIN ne sont que des
    // touches en trop, qui creusent un vide dans la carte. On ne rogne donc que
    // les extrémités — jamais le milieu.
    for (const champ of ["conseil", "histoire"]) {
      if (typeof champs[champ] === "string") champs[champ] = champs[champ].trim() || null;
    }
    // un ancien ne garde pas la situation « élève » : défaut sensé = étudiant
    if (!estEleve && champs.situation === "eleve") champs.situation = "etudiant";
    const { error } = await supabase.from("profiles").update(champs).eq("id", id);
    if (!error) { setEnregistre(empreinte(profil)); memoire.ecrire("profil.moi", profil); routeur.refresh(); }
    setToast(error ? "Échec de l'enregistrement : " + texteErreur(error) : "Profil enregistré ✓");
    setTimeout(() => setToast(""), 3000);
  };

  // Déconnexion (06/12) : ménage de l'appareil, fermeture de la session de CET
  // appareil seulement, rechargement complet — voir lib/appareil.js. « Tous mes
  // appareils » est un geste à part (téléphone perdu, session oubliée ailleurs).
  const [sortie, setSortie] = useState(false);
  const deconnecter = async () => {
    setSortie(true);
    await fermerSession(supabase);
  };
  const deconnecterPartout = async () => {
    if (!confirm("Fermer ta session sur TOUS les appareils où ton compte est ouvert, celui-ci compris ? Les notifications s'arrêtent partout. Tu pourras te reconnecter aussitôt.")) return;
    setSortie(true);
    await fermerSession(supabase, { partout: true });
  };

  const supprimerCompte = async () => {
    if (!confirm("Supprimer définitivement ton compte et toutes tes données ? Cette action est irréversible.")) return;
    // la photo se supprime via l'API Storage tant que la session existe
    // (le DELETE direct en base est interdit par Supabase)
    if (profil.photo_url) {
      await supabase.storage.from("photos").remove([`${profil.id}.jpg`]);
    }
    // puis le compte auth (profil + parcours partent en cascade)
    const { error } = await supabase.rpc("supprimer_mon_compte");
    if (error) {
      setToast("La suppression a échoué : " + texteErreur(error));
      setTimeout(() => setToast(""), 4000);
      return;
    }
    await fermerSession(supabase);
  };

  if (!profil) {
    return (
      <main className="page avec-tabbar">
        <SqueletteEnTeteListe avecRecherche={false} />
        <SqueletteFormulaire />
        <TabBar actif="Mon profil" />
      </main>
    );
  }

  // encore élève ? (piloté par la promotion + la date, bascule à la rentrée d'octobre)
  const estEleve = estEncoreEleve(profil.promotions?.numero);
  // il vient de sortir : on l'accueille tant qu'il n'a RIEN mis à jour. Dès qu'il
  // touche l'un des trois (en une ligne / situation / domaine), le message disparaît.
  const aMigrer = !estEleve && profil.domaine === "eleve"
    && profil.situation === "eleve" && !profil.statut_titre;
  const completion = tauxCompletion(profil);
  const manques = manquesCompletion(profil);

  return (
    <GlisserRafraichir onRafraichir={charger}>
    <main className="page avec-tabbar bu-mon-profil">
      <header className="f-tete tete-etude" style={{ paddingTop: 20 }}>
        <RetourDynamique secours="/annuaire" libelle="Retour" />
        <h1>Modifier <br />mon <em>profil</em></h1>
        <p>
          {profil.refuse_le
            ? "Ta demande d'inscription n'a pas été retenue : ton profil n'apparaît pas dans l'annuaire."
            : profil.statut_compte === "en_attente"
            ? "Ton compte est en attente de validation par un délégué — tu peux déjà compléter ton profil."
            : "Un profil complet et à jour aide les autres à te trouver."}
        </p>
      </header>

      <div className="e-completion">
        <div className="e-cerc" style={{ background: `conic-gradient(var(--bleu-clair) ${completion * 3.6}deg, var(--ligne) ${completion * 3.6}deg)` }}>
          <b>{completion}%</b>
        </div>
        <div className="txt">
          <b>{profil.prenom} {profil.nom} · Promo {profil.promotions?.numero}</b>
          <span>
            {completion === 100 ? "Profil complet, bravo !" : <>Il te manque {manques.map((m, i) => (
              <span key={m.ancre}>{i > 0 && (i === manques.length - 1 ? " et " : ", ")}<a href={`#${m.ancre}`} onClick={(e) => { e.preventDefault(); document.getElementById(m.ancre)?.scrollIntoView({ behavior: "smooth", block: "center" }); }}>{m.nom}</a></span>
            ))}.</>}
          </span>
          {profil.statut_compte === "valide" && (
            <Link href={`/profil/${profil.id}`} className="mp-voir"><Eye size={13} aria-hidden /> Voir mon profil comme les autres le voient</Link>
          )}
        </div>
      </div>
      <Sommaire sections={CHAPITRES} aria="Chapitres de mon profil" className="mp-sommaire" />

      <div className="f-corps">
        <DemandesRecues signale={(m) => { setToast(m); setTimeout(() => setToast(""), 3500); }} />

        {aMigrer && (
          <div style={{ background: "rgba(59,111,209,.12)", border: "1px solid rgba(59,111,209,.4)", borderRadius: 16, padding: "14px 16px", fontSize: 13.5, color: "var(--texte)", lineHeight: 1.55 }}>
            🎉 Tu es maintenant un ancien ! Choisis ton <b>domaine</b>{" "}et ta <b>situation</b>{" "}
            ci-dessous, et n&apos;hésite pas à ajouter ton poste et un conseil aux cadets.
          </div>
        )}

        <h2 className="a-titre mp-chapitre" id="ch-identite">Mon identité</h2>
        <div className="champ" id="mp-photo">
          <label>Ma photo</label>
          <Photo profil={profil}
            onPhoto={(url) => { setProfil({ ...profil, photo_url: url }); routeur.refresh(); }}
            signale={(m) => { setToast(m); setTimeout(() => setToast(""), 3000); }} />
        </div>

        {!estEleve && (
          <div className="champ">
            <label htmlFor="titre">En une ligne (poste, école…)</label>
            <input id="titre" className="saisie" placeholder="Ex. : Data scientist — M2 IA à Montréal"
              value={profil.statut_titre ?? ""} onChange={majChamp("statut_titre")} />
          </div>
        )}

        <div className="champ">
          <label htmlFor="situation">Situation actuelle</label>
          {estEleve ? (
            <p style={{ fontSize: 13, color: "var(--texte-2)", background: "var(--carte)", border: "1px solid var(--ligne)", borderRadius: 16, padding: "13px 16px" }}>
              🎓 Élève au lycée — tu choisiras ta situation quand tu commenceras tes études supérieures.
            </p>
          ) : (
            <select id="situation" className="saisie" value={profil.situation === "eleve" ? "etudiant" : profil.situation} onChange={majChamp("situation")}>
              {SITUATIONS.map((s) => (
                <option key={s.cle} value={s.cle}>{s.nom}</option>
              ))}
            </select>
          )}
        </div>

        <div className="champ">
          <label htmlFor="mp-domaine">Domaine principal</label>
          {estEleve ? (
            <p style={{ fontSize: 13, color: "var(--texte-2)", background: "var(--carte)", border: "1px solid var(--ligne)", borderRadius: 16, padding: "13px 16px" }}>
              🎓 Élève — ton domaine s&apos;ouvrira quand tu entreras dans les études supérieures.
            </p>
          ) : (
            <>
              <select id="mp-domaine" className="saisie" value={profil.domaine === "eleve" ? "" : profil.domaine}
                onChange={(e) => setProfil({
                  ...profil, domaine: e.target.value,
                  // la précision n'a de sens que pour « Autre »
                  domaine_precision: e.target.value === "autre" ? profil.domaine_precision : null,
                })}>
                {profil.domaine === "eleve" && <option value="">— Choisis ton domaine —</option>}
                {DOMAINES.map((d) => (
                  <option key={d.cle} value={d.cle}>{d.nom}</option>
                ))}
              </select>
              {profil.domaine === "autre" && (
                <input className="saisie" style={{ marginTop: 10 }} maxLength={40}
                  placeholder="Précise ton domaine (ex. : Droit, Aviation…)"
                  aria-label="Précision du domaine"
                  value={profil.domaine_precision ?? ""}
                  onChange={(e) => setProfil({ ...profil, domaine_precision: e.target.value || null })} />
              )}
            </>
          )}
        </div>

        <div className="champ" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <div>
            <label htmlFor="ville">Ville</label>
            <input id="ville" className="saisie" value={profil.ville ?? ""} onChange={majChamp("ville")} />
          </div>
          <div>
            <label htmlFor="pays">Pays</label>
            <ChoixPays id="pays" valeur={profil.pays}
              onChange={(code) => setProfil({ ...profil, pays: code })} />
          </div>
        </div>

        <h2 className="a-titre mp-chapitre" id="ch-transmets">Ce que je transmets</h2>
        {!estEleve && (
        <div className="champ">
          <label htmlFor="conseil">Mon conseil aux cadets</label>
          <textarea id="conseil" className="saisie" rows={3}
            value={profil.conseil ?? ""} onChange={majChamp("conseil")} />
          {(profil.conseil ?? "").trim() && (
            <div style={{ borderLeft: "1px solid var(--ligne)", paddingLeft: 12, marginTop: -16, paddingTop: 26 }}>
              <label htmlFor="conseil-theme" style={{ fontSize: 12.5, color: "var(--brume)", display: "block", marginBottom: 6 }}>
                Sur quoi porte ton conseil ?
              </label>
              <select id="conseil-theme" className="saisie"
                value={THEMES_CONSEIL.includes(profil.conseil_theme) ? profil.conseil_theme : (profil.conseil_theme ? "__autre__" : "")}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === "__autre__") setProfil({ ...profil, conseil_theme: " " }); // ouvre le champ libre
                  else setProfil({ ...profil, conseil_theme: v || null });
                }}>
                <option value="">Général</option>
                {THEMES_CONSEIL.map((t) => <option key={t} value={t}>{t}</option>)}
                <option value="__autre__">Autre thème…</option>
              </select>
              {profil.conseil_theme !== null && profil.conseil_theme !== undefined
                && !THEMES_CONSEIL.includes(profil.conseil_theme) && profil.conseil_theme !== "" && (
                <input className="saisie" style={{ marginTop: 8 }} maxLength={40} autoFocus
                  placeholder="Précise le thème de ton conseil"
                  aria-label="Thème du conseil"
                  value={profil.conseil_theme.trimStart()}
                  onChange={(e) => setProfil({ ...profil, conseil_theme: e.target.value || null })} />
              )}
            </div>
          )}
        </div>

        )}

        <div className="champ">
          <label htmlFor="histoire">Mon histoire (optionnel)</label>
          <textarea id="histoire" className="saisie" rows={6} maxLength={2000}
            placeholder="Raconte ton chemin depuis le LSNO : les choix, les doutes, les déclics… Ce qui pourrait inspirer un cadet ou un jeune ancien."
            value={profil.histoire ?? ""} onChange={majChamp("histoire")} />
          {(profil.histoire ?? "").length > 1700 && (
            <p style={{ fontSize: 11.5, color: "var(--brume)", marginTop: 5 }}>
              {2000 - profil.histoire.length} caractères restants
            </p>
          )}
        </div>

        <div className="champ">
          <label>Mon parcours</label>
          <Parcours profilId={profil.id}
            signale={(m) => { setToast(m); setTimeout(() => setToast(""), 3000); }} />
        </div>

        {!estEleve && (<>
        <div className="grande-partie" style={{ display: "grid" }}>
        <div className="e-ligne">
          <span className="ico"><Handshake size={16} strokeWidth={1.8} aria-hidden /></span>
          <span className="val">Je réponds aux cadets</span>
          <div className="seg">
            <button className={profil.repond_cadets ? "on" : ""}
              onClick={() => setProfil({ ...profil, repond_cadets: true })}>Oui</button>
            <button className={!profil.repond_cadets ? "on" : ""}
              onClick={() => setProfil({ ...profil, repond_cadets: false })}>Non</button>
          </div>
        </div>

        {profil.repond_cadets && (
          <details style={{ borderLeft: "1px solid var(--ligne)", paddingLeft: 12, marginTop: -16, paddingTop: 26 }}>
            <summary style={{ cursor: "pointer", display: "flex", alignItems: "center", fontSize: 11.5, letterSpacing: ".1em", textTransform: "uppercase", color: "var(--brume)" }}>
              Sur quels sujets ? (8 max)
              <ChevronDown size={16} className="chevron" aria-hidden style={{ marginLeft: "auto" }} />
            </summary>
            <div style={{ marginTop: 9 }}>
              <div className="sujets-choix">
                {/* pastilles proposées + celles que le membre a créées */}
                {[...SUJETS_CADETS, ...sujets.filter((s) => !SUJETS_CADETS.includes(s))].map((s) => (
                  <button key={s} type="button"
                    className={`sujet-case${sujets.includes(s) ? " choisi" : ""}`}
                    onClick={() => basculeSujet(s)} aria-pressed={sujets.includes(s)}>
                    {s}
                  </button>
                ))}
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                <input className="saisie" style={{ flex: 1, padding: "10px 12px", fontSize: 13 }}
                  placeholder="Ajouter mon propre sujet…" maxLength={40}
                  value={sujetLibre} onChange={(e) => setSujetLibre(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); ajouteSujetLibre(); } }} />
                <button type="button" className="btn btn-nu" style={{ padding: "10px 14px", fontSize: 13 }}
                  onClick={ajouteSujetLibre}>
                  Ajouter
                </button>
              </div>
              <p style={{ fontSize: 12, color: "var(--brume)", marginTop: 8, lineHeight: 1.5 }}>
                Affichés sur ton profil sous « Répond aux cadets » — ça aide à oser te contacter.
              </p>
            </div>
          </details>
        )}
        </div>
        </>)}

        <h2 className="a-titre mp-chapitre" id="ch-contacts">Mes contacts</h2>
        <details>
          <summary style={{ cursor: "pointer", display: "flex", alignItems: "center", fontSize: 11.5, letterSpacing: ".1em", textTransform: "uppercase", color: "var(--brume)" }}>
            Mes contacts, et qui peut les voir
            <ChevronDown size={16} className="chevron" aria-hidden style={{ marginLeft: "auto" }} />
          </summary>
          <div style={{ marginTop: 9 }}>
            <div className="e-visi">
              {CONTACTS.map((c) => (
                <div key={c.cle} className="e-ligne" style={{ rowGap: 8 }}>
                  <span className="ico"><c.Ico size={16} aria-hidden /></span>
                  <input
                    className="saisie"
                    style={{ flex: 1, minWidth: 140, padding: "10px 12px", fontSize: 13 }}
                    placeholder={c.exemple}
                    aria-label={c.nom}
                    value={profil[c.valeur] ?? ""}
                    onChange={majChamp(c.valeur)}
                  />
                  <div className="seg" role="radiogroup" aria-label={`Visibilité ${c.nom}`}>
                    {VISIBILITES.map((v) => (
                      <button key={v.cle}
                        className={profil[c.cle] === v.cle ? "on" : ""}
                        onClick={() => setProfil({ ...profil, [c.cle]: v.cle })}
                        role="radio" aria-checked={profil[c.cle] === v.cle}>
                        {v.nom}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <p style={{ fontSize: 12, color: "var(--brume)", marginTop: 8, lineHeight: 1.5 }}>
              « Membres » : cliquable par les membres validés · « Demande » : ils voient que le
              contact existe, pas sa valeur · « Masqué » : invisible.
            </p>
          </div>
        </details>

        <h2 className="a-titre mp-chapitre" id="ch-compte">Mon compte</h2>
        <Notifications profil={profil} />
        <DoubleAuth profil={profil} />
        <ChangerEmail />
        <Blocages />

        <div style={{ display: "grid", gap: 18 }}>
          <div className="champ">
            <label>Apparence</label>
            <ChoixTheme compact />
            <p style={{ fontSize: 12, color: "var(--brume)", marginTop: 8, lineHeight: 1.5 }}>
              « Auto » suit l&apos;heure de ton appareil : clair le jour, sombre la nuit.
            </p>
          </div>
          <button className="btn btn-or btn-bloc" onClick={enregistrer}>Enregistrer</button>
        </div>
      </div>

      {/* le compte, à part du profil : bande pierre, comme les mentions d'À propos */}
      <section className="n-cloture compte">
        <p className="lbl">Mon compte</p>
        <div className="mp-compte">
          {profil.role && profil.role !== "membre" && (
            <Link href="/admin" className="btn btn-or">Espace {profil.role === "admin" ? "admin" : "délégué"} · Validation</Link>
          )}
          <Link href="/a-propos" className="btn btn-nu">À propos du réseau</Link>
          <Link href="/mot-de-passe/nouveau" className="btn btn-nu">Changer mon mot de passe</Link>
          <button className="btn btn-nu" onClick={deconnecter} disabled={sortie}>{sortie ? "Déconnexion…" : "Se déconnecter"}</button>
        </div>
        <p className="mp-partout">
          Téléphone perdu, session restée ouverte ailleurs ?{" "}
          <button type="button" onClick={deconnecterPartout} disabled={sortie}>Déconnecter tous mes appareils</button>
        </p>
        <button className="e-danger" onClick={supprimerCompte}>
          Supprimer mon compte et mes données
        </button>
      </section>

      {/* barre qui suit : des modifications attendent d'être enregistrées */}
      <div className={`mp-barre${modifie ? " la" : ""}`} role="status" aria-hidden={!modifie}>
        <span>Modifications non enregistrées</span>
        <button className="btn btn-or" onClick={enregistrer} tabIndex={modifie ? 0 : -1}>Enregistrer</button>
      </div>

      <div className={`toast${toast ? " la" : ""}`} role="status">{toast}</div>
      <RestaurerDefilement />
      <AllerAAncre />   {/* /mon-profil#ch-compte (mode d'emploi) : les chapitres n'existent qu'une fois le profil chargé */}
      <TabBar actif="Mon profil" />
    </main>
    </GlisserRafraichir>
  );
}
