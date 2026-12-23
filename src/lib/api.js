import { creerClientServeur } from "@/lib/supabase/server";
import { sansCompteAmicale } from "@/lib/compteAmicale";

// ============================================================
// Lectures serveur (Server Components). La sécurité réelle est
// dans les règles RLS : ces requêtes ne renvoient que ce que le
// compte connecté a le droit de voir.
// ============================================================

function profilVersUI(p) {
  return {
    id: p.id,
    prenom: p.prenom,
    nom: p.nom,
    photo: p.photo_url,
    promotion: p.promotions?.numero ?? null,
    domaine: p.domaine,
    domainePrecision: p.domaine_precision,
    situation: p.situation,
    pays: p.pays,
    ville: p.ville,
    statut: p.statut_titre,
    conseil: p.conseil,
    histoire: p.histoire,
    repondAuxCadets: p.repond_cadets,
    sujetsCadets: p.sujets_cadets ?? [],
    role: p.role,
    contacts: {
      whatsapp: p.whatsapp_visi,
      linkedin: p.linkedin_visi,
      email: p.email_visi,
    },
    parcours: (p.parcours ?? [])
      // du présent vers le passé, quel que soit l'ordre de saisie :
      // « en cours » (annee_fin null) d'abord, puis années décroissantes
      .sort((a, b) =>
        (b.annee_fin ?? 9999) - (a.annee_fin ?? 9999) ||
        (b.annee_debut ?? 0) - (a.annee_debut ?? 0)
      )
      .map((e) => ({
        annees: e.annee_fin
          ? `${e.annee_debut} — ${e.annee_fin}`
          : `${e.annee_debut} — aujourd'hui`,
        titre: e.titre,
        detail: [e.etablissement, e.ville].filter(Boolean).join(", "),
        actuel: !e.annee_fin,
      })),
  };
}

const CHAMPS_PROFIL =
  "id, prenom, nom, photo_url, domaine, domaine_precision, situation, statut_titre, conseil, histoire, repond_cadets, sujets_cadets, ville, pays, whatsapp_visi, email_visi, linkedin_visi, role, promotions(numero), parcours(titre, etablissement, ville, annee_debut, annee_fin, ordre)";

export async function listeMembres() {
  const supabase = await creerClientServeur();
  const { data, error } = await supabase
    .from("profiles")
    .select(CHAMPS_PROFIL)
    .eq("statut_compte", "valide")
    .order("prenom");
  if (error) {
    console.error("listeMembres:", error.message);
    return [];
  }
  return data.map(profilVersUI);
}

export async function lireProfil(id) {
  const supabase = await creerClientServeur();
  const { data, error } = await supabase
    .from("profiles")
    .select(CHAMPS_PROFIL)
    .eq("id", id)
    .maybeSingle();
  if (error) {
    console.error("lireProfil:", error.message);
    return null;
  }
  return data ? profilVersUI(data) : null;
}

// Fin de page du profil consulté : 4 anciens de la même promo puis 4 du
// même domaine (sans doublon, jamais le profil lui-même), tirés VRAIMENT au
// hasard parmi tous les candidats à chaque ouverture (choix du 25/09). On lit
// tous les candidats mais seulement six petites colonnes : une promo ou un
// domaine entier reste quelques dizaines de lignes. « Élève » et « Autre »
// sont trop vagues pour un voisinage par domaine.
const CHAMPS_VOISIN = "id, prenom, nom, photo_url, domaine, domaine_precision, promotions!inner(numero)";
function tirer(liste, n, exclus = new Set()) {
  const l = (liste ?? []).filter((m) => !exclus.has(m.id));
  for (let i = l.length - 1; i > 0; i--) {          // mélange de Fisher-Yates
    const j = Math.floor(Math.random() * (i + 1));
    [l[i], l[j]] = [l[j], l[i]];
  }
  return l.slice(0, n);
}
export async function profilsVoisins(id, promotion, domaine) {
  const supabase = await creerClientServeur();
  const base = () => supabase.from("profiles").select(CHAMPS_VOISIN).eq("statut_compte", "valide").neq("id", id);
  const [rp, rd] = await Promise.all([
    promotion == null ? Promise.resolve({ data: [] }) : base().eq("promotions.numero", promotion),
    !domaine || domaine === "eleve" || domaine === "autre" ? Promise.resolve({ data: [] }) : base().eq("domaine", domaine),
  ]);
  if (rp.error) console.error("profilsVoisins (promo):", rp.error.message);
  if (rd.error) console.error("profilsVoisins (domaine):", rd.error.message);
  const promo = tirer(rp.data, 4);
  const dom = tirer(rd.data, 4, new Set(promo.map((m) => m.id)));
  return { promo, domaine: dom };
}

export async function statsPubliques() {
  const supabase = await creerClientServeur();
  const { data, error } = await supabase.rpc("stats_publiques");
  if (error || !data) {
    console.error("statsPubliques:", error?.message);
    return { anciens: 0, pays: 0, promotions: 9, parDomaine: {}, parPays: {}, parPromo: {} };
  }
  return {
    anciens: data.anciens,
    pays: data.pays,
    promotions: data.promotions,
    parDomaine: data.par_domaine ?? {},
    parPays: data.par_pays ?? {},
    parPromo: data.par_promo ?? {},
  };
}

export async function lireContacts(id) {
  // Valeurs filtrées PAR LA BASE selon la visibilité choisie par le membre :
  // une valeur « demande » ou « masqué » ne quitte jamais Postgres.
  const supabase = await creerClientServeur();
  const { data, error } = await supabase.rpc("contacts_de", { cible: id });
  if (error) {
    console.error("lireContacts:", error.message);
    return null;
  }
  return data;
}

export async function listeConseils() {
  // Tous les conseils aux cadets, pour la page /conseils (groupés par domaine côté UI).
  const supabase = await creerClientServeur();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, prenom, nom, photo_url, domaine, domaine_precision, conseil, conseil_theme, promotions(numero)")
    .eq("statut_compte", "valide")
    .not("conseil", "is", null)
    .neq("conseil", "")
    .order("prenom");
  if (error) {
    console.error("listeConseils:", error.message);
    return [];
  }
  return data ?? [];
}

// Les délégués (page À propos) : membres validés portant le rôle, par promotion
export async function listeDelegues() {
  const supabase = await creerClientServeur();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, prenom, nom, photo_url, domaine, domaine_precision, promotions!inner(numero)")
    .eq("statut_compte", "valide").eq("role", "delegue");
  if (error) {
    console.error("listeDelegues:", error.message);
    return [];
  }
  return (data ?? []).sort((x, y) => (x.promotions.numero - y.promotions.numero) || x.prenom.localeCompare(y.prenom, "fr"));
}

export async function apercuProfil(id) {
  // Vitrine publique volontaire (nom, photo, promo, une ligne) pour les
  // aperçus de partage — fonctionne SANS session (fonction dédiée en base).
  const supabase = await creerClientServeur();
  const { data, error } = await supabase.rpc("apercu_profil", { cible: id });
  if (error) {
    console.error("apercuProfil:", error.message);
    return null;
  }
  return data;
}

// Une offre complète (page /offres/[id] et feuille glissante) — même sélection
// que la liste, la RLS réserve la lecture aux membres validés.
const CHAMPS_OFFRE = "id, type, titre, description, domaine, pays, ville, date_limite, lien, statut, cree_le, posteur:profiles!offres_posteur_fkey(id, prenom, nom, photo_url, promotions(numero)), fichiers:offre_fichiers(id, chemin, nom, type)";
export async function lireOffre(id) {
  const supabase = await creerClientServeur();
  const { data, error } = await supabase.from("offres").select(CHAMPS_OFFRE).eq("id", Number(id)).maybeSingle();
  if (error) {
    console.error("lireOffre:", error.message);
    return null;
  }
  return data;
}

// Fin de page d'une offre ouverte : jusqu'à 3 autres offres actives (les
// échéances les plus proches d'abord, puis les plus récentes) et jusqu'à 4
// anciens du même domaine (ceux qui répondent aux cadets d'abord, tirés au
// hasard parmi tous). « Élève » et « Autre » sont trop vagues pour un domaine.
export async function suiteOffre(id, domaine) {
  const supabase = await creerClientServeur();
  const limite60 = new Date(Date.now() - 60 * 86400000).toISOString();
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const [ro, ra] = await Promise.all([
    supabase.from("offres")
      .select("id, type, titre, domaine, pays, ville, date_limite, cree_le")
      .eq("statut", "active").neq("id", Number(id))
      .or(`date_limite.gte.${aujourdhui},and(date_limite.is.null,cree_le.gte.${limite60})`)
      .order("date_limite", { ascending: true, nullsFirst: false })
      .order("cree_le", { ascending: false })
      .limit(3),
    !domaine || domaine === "eleve" || domaine === "autre"
      ? Promise.resolve({ data: [] })
      : supabase.from("profiles")
          .select("id, prenom, nom, photo_url, domaine, domaine_precision, repond_cadets, promotions!inner(numero)")
          .eq("statut_compte", "valide").eq("domaine", domaine),
  ]);
  if (ro.error) console.error("suiteOffre (offres):", ro.error.message);
  if (ra.error) console.error("suiteOffre (anciens):", ra.error.message);
  const l = [...(ra.data ?? [])];
  for (let i = l.length - 1; i > 0; i--) {                    // mélange, puis ceux qui répondent devant
    const j = Math.floor(Math.random() * (i + 1));
    [l[i], l[j]] = [l[j], l[i]];
  }
  l.sort((x, y) => (y.repond_cadets ? 1 : 0) - (x.repond_cadets ? 1 : 0));
  return { offres: ro.data ?? [], anciens: l.slice(0, 4) };
}

export async function apercuOffre(id) {
  // Vitrine d'une offre pour les aperçus de partage (sans session).
  const supabase = await creerClientServeur();
  const { data, error } = await supabase.rpc("apercu_offre", { cible: Number(id) });
  if (error) {
    console.error("apercuOffre:", error.message);
    return null;
  }
  return data;
}

export async function statutDemande(cibleId) {
  // Ma demande de mise en relation vers ce profil (null si aucune)
  const supabase = await creerClientServeur();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from("demandes_contact")
    .select("statut")
    .eq("demandeur", user.id)
    .eq("cible", cibleId)
    .maybeSingle();
  return data?.statut ?? null;
}

export async function utilisateurCourant() {
  const supabase = await creerClientServeur();
  // getClaims (vérification locale du jeton) donne l'id ET le niveau « aal »
  // sans appel séparé — c'est ce niveau qui manquait pour repérer un compte
  // protégé qui n'a pas encore franchi son code cette session (migration 46).
  const { data: jeton } = await supabase.auth.getClaims();
  if (!jeton?.claims) return null;
  const { data } = await supabase
    .from("profiles")
    .select("id, prenom, nom, role, statut_compte, refuse_le, situation, statut_titre, ville, pays, conseil, photo_url, domaine, domaine_precision, whatsapp_visi, email_visi, linkedin_visi, double_auth_active, promotions(numero)")
    .eq("id", jeton.claims.sub)
    .maybeSingle();
  if (!data) return null;
  // ⚠ « / » est volontairement une page PUBLIQUE (middleware) qui affiche en
  // plus l'accueil membre si la session est valide — donc la protection du
  // middleware (qui bloque les pages non publiques) ne s'y applique pas.
  // Même règle appliquée ici : sans elle, quitter l'écran du code sans le
  // saisir suffisait à voir l'accueil connecté (signalé le 03/08).
  const { double_auth_active, ...profil } = data;
  if (profil.role !== "membre" && double_auth_active && jeton.claims.aal !== "aal2") {
    return null;
  }
  return profil;
}

// Tout ce qu'affiche l'accueil d'un membre connecté (chaque bloc est
// naturellement protégé par la RLS).
export async function donneesAccueilMembre(moi) {
  const supabase = await creerClientServeur();
  const limite60 = new Date(Date.now() - 60 * 86400000).toISOString();
  const aujourdhui = new Date().toISOString().slice(0, 10);

  const [nouveaux, offres, conseils, demandes, stats, questions] = await Promise.all([
    sansCompteAmicale(supabase
      .from("profiles")
      .select("id, prenom, nom, photo_url, domaine, domaine_precision, promotions(numero)")
      .eq("statut_compte", "valide")
      .neq("id", moi.id))
      // « nouveau » = validé depuis moins de 30 jours (sinon la section se retire)
      .gte("valide_le", new Date(Date.now() - 30 * 86400000).toISOString())
      .order("valide_le", { ascending: false, nullsFirst: false })
      .limit(5),
    supabase
      .from("offres")
      .select("id, type, titre, posteur:profiles!offres_posteur_fkey(prenom, nom)")
      .eq("statut", "active")
      .or(`date_limite.gte.${aujourdhui},and(date_limite.is.null,cree_le.gte.${limite60})`)
      .order("cree_le", { ascending: false })
      .limit(3),
    supabase
      .from("profiles")
      .select("id, prenom, nom, photo_url, conseil, promotions(numero)")
      .eq("statut_compte", "valide")
      .not("conseil", "is", null)
      .neq("conseil", "")
      .limit(50),
    ["delegue", "admin"].includes(moi.role)
      ? supabase
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .eq("statut_compte", "en_attente")
      : Promise.resolve({ count: 0 }),
    supabase.rpc("stats_publiques"),
    supabase.rpc("liste_questions", { p_filtre: "sans_reponse", p_theme: null, p_limite: 3, p_avant: null, p_q: null }),
  ]);

  const listeConseils = conseils.data ?? [];
  return {
    questions: (questions.data ?? []).filter((q) => !q.masquee),
    nouveaux: nouveaux.data ?? [],
    offres: offres.data ?? [],
    conseil: listeConseils.length
      ? listeConseils[Math.floor(Math.random() * listeConseils.length)]
      : null,
    demandesEnAttente: demandes.count ?? 0,
    parPromo: stats.data?.par_promo ?? {},
    parPays: stats.data?.par_pays ?? {},
    parDomaine: stats.data?.par_domaine ?? {},
  };
}

// ---------- Questions aux anciens (migration 59) ----------
export async function lireQuestionServeur(id) {
  const supabase = await creerClientServeur();
  const { data, error } = await supabase.rpc("lire_question", { p_id: Number(id) });
  if (error) { console.error("lireQuestionServeur:", error.message); return null; }
  return data ?? null;
}

export async function lireEvenementServeur(id) {
  const supabase = await creerClientServeur();
  const { data, error } = await supabase.rpc("lire_evenement", { p_id: Number(id) });
  if (error) { console.error("lireEvenementServeur:", error.message); return null; }
  return data ?? null;
}

// ---------- Le Fil (migration 52) ----------
// bravos + commentaires d'une offre (ou d'un conseil), pour la feuille et la page
export async function lireInteractions(type, id) {
  const supabase = await creerClientServeur();
  const [{ data: cpt }, { data: liste }] = await Promise.all([
    supabase.rpc("bravos_de", { p_type: type, p_id: String(id) }),
    type === "conseil" ? Promise.resolve({ data: [] }) : supabase.rpc("commentaires_de", { p_type: type, p_id: String(id) }),
  ]);
  return { bravos: cpt?.bravos ?? 0, jai_bravo: cpt?.jai_bravo ?? false, commentaires: cpt?.commentaires ?? 0, liste: liste ?? [] };
}

// Une publication en pleine page ou en feuille : auteur, compteurs, « j'ai
// bravo » (bravos_de s'appuie sur auth.uid(), donc sur la session du lecteur).
export async function lirePublication(id) {
  const supabase = await creerClientServeur();
  const { data: p } = await supabase
    .from("publications")
    .select("id, texte, media_chemin, media_type, media_expire_le, photos, visibilite, masquee, cree_le, mentions, auteur:profiles!publications_auteur_fkey(id, prenom, nom, photo_url, promotions(numero))")
    .eq("id", id).maybeSingle();
  if (!p) return null;
  const [{ data: cpt }, { data: commentaires }, { data: mentionnes }] = await Promise.all([
    supabase.rpc("bravos_de", { p_type: "publication", p_id: String(p.id) }),
    supabase.rpc("commentaires_de", { p_type: "publication", p_id: String(p.id) }),
    p.mentions?.length ? supabase.from("profiles").select("id, prenom, nom").in("id", p.mentions) : Promise.resolve({ data: [] }),
  ]);
  return {
    publication: {
      ...p,
      auteur: { id: p.auteur.id, prenom: p.auteur.prenom, nom: p.auteur.nom, photo_url: p.auteur.photo_url, promo: p.auteur.promotions?.numero },
      mentions: mentionnes ?? [],
      bravos: cpt?.bravos ?? 0, jai_bravo: cpt?.jai_bravo ?? false, commentaires: cpt?.commentaires ?? 0,
    },
    commentaires: commentaires ?? [],
  };
}
