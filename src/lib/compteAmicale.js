// Le compte de l'Amicale (« Opportunités LSNO ») : un compte de service tenu par le comité, qui relaie les offres
// repérées pour le réseau, afin qu'elles ne paraissent pas toutes venir d'un même membre. Ce n'est pas un ancien :
// sous une offre, on n'écrit pas sa promotion (elle reste obligatoire dans la base, elle n'a simplement pas de sens
// ici) — son nom et la date suffisent, sans autre mention (choix de l'administrateur, 23/12/2026).
// L'identifiant est fixé à la création du compte (opération ponctuelle dans la base, hors migrations). Une autre
// amicale qui reprend ce code y met l'identifiant de son propre compte, ou laisse une chaîne vide.
export const ID_COMPTE_AMICALE = "ec21763c-c85b-4c08-84e2-ec6695445a6d";

export const estCompteAmicale = (id) => !!id && id === ID_COMPTE_AMICALE;

// À poser sur une requête de profils pour en écarter ce compte : il n'a pas sa place parmi les « nouveaux
// membres » (cartes « Ils viennent d'arriver » de l'accueil, arrivées du fil) — ce n'est pas quelqu'un qui arrive.
export const sansCompteAmicale = (requete) => (ID_COMPTE_AMICALE ? requete.neq("id", ID_COMPTE_AMICALE) : requete);

// ce qui s'écrit après le nom de l'auteur d'une offre : sa promotion — rien pour le compte de service
export function rattachement(profil) {
  return estCompteAmicale(profil?.id) ? "" : `Promo ${profil?.promotions?.numero}`;
}
