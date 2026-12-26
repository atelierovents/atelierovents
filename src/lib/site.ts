// Coordonnées de l’atelier, partagées par le pied de page et la page Contact :
// une seule source, pour qu’un changement de numéro n’en oublie pas un.
export const site = {
  name: 'Atelier Ô Vents',
  url: 'https://atelierovents.fr',
  street: '15 avenue de la Tour',
  postalCode: '12330',
  city: "Clairvaux-d’Aveyron",
  region: 'Occitanie',
  country: 'FR',
  phone: { label: '07 89 84 36 01', href: 'tel:+33789843601' },
  email: 'contact@atelierovents.fr',
  // Position de l’atelier, déjà utilisée pour la carte de la page Contact.
  geo: { lat: 44.427528, lon: 2.4106785 },
};

export const addressLine = `${site.street}, ${site.postalCode} ${site.city}`;
