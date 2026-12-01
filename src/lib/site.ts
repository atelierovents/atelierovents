// Coordonnées de l’atelier, partagées par le pied de page et la page Contact :
// une seule source, pour qu’un changement de numéro n’en oublie pas un.
export const site = {
  name: 'Atelier Ô Vents',
  street: '15 avenue de la Tour',
  postalCode: '12330',
  city: "Clairvaux-d’Aveyron",
  phone: { label: '07 89 84 36 01', href: 'tel:+33789843601' },
  email: 'contact@atelierovents.fr',
};

export const addressLine = `${site.street}, ${site.postalCode} ${site.city}`;
