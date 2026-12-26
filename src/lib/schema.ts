import { site } from './site';

/**
 * Données structurées schema.org.
 *
 * Elles décrivent l’atelier (LocalBusiness) et, sur les fiches d’occasion, le
 * produit et son offre. Les valeurs viennent de `site.ts` et du contenu, pour
 * qu’une correction de coordonnées se retrouve partout.
 */

type JsonLd = Record<string, unknown>;

const origin = site.url.replace(/\/$/, '');

export function localBusinessSchema(): JsonLd {
  return {
    '@type': 'LocalBusiness',
    '@id': `${origin}/#atelier`,
    name: site.name,
    description:
      'Entretien et réparation d’instruments à vent, cuivres et bois, vente d’occasion et location, à Clairvaux-d’Aveyron.',
    url: `${origin}/`,
    telephone: site.phone.href.replace(/^tel:/, ''),
    email: site.email,
    image: `${origin}/images/og-atelier-ovents.jpg`,
    logo: `${origin}/images/logo-atelier-ovents.png`,
    address: {
      '@type': 'PostalAddress',
      streetAddress: site.street,
      postalCode: site.postalCode,
      addressLocality: site.city,
      addressRegion: site.region,
      addressCountry: site.country,
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: site.geo.lat,
      longitude: site.geo.lon,
    },
    hasMap: `https://www.openstreetmap.org/?mlat=${site.geo.lat}&mlon=${site.geo.lon}#map=17/${site.geo.lat}/${site.geo.lon}`,
    // Le site annonce « Accueil sur rendez-vous » : pas d’horaires inventés.
    byAppointmentOnly: true,
  };
}

/** Retire le Markdown pour garder un texte lisible par les moteurs. */
function toPlainText(markdown?: string) {
  return (markdown ?? '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`>#]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

interface ProductInput {
  name: string;
  description?: string;
  images: string[];
  url: string;
  price?: number;
  sold?: boolean;
  sku?: string;
}

export function productSchema(input: ProductInput): JsonLd {
  const product: JsonLd = {
    '@type': 'Product',
    '@id': `${input.url}#product`,
    name: input.name,
    url: input.url,
    itemCondition: 'https://schema.org/UsedCondition',
  };

  const description = toPlainText(input.description);
  if (description) product.description = description;
  if (input.sku) product.sku = input.sku;
  if (input.images.length > 0) {
    product.image = input.images.map((src) => new URL(src, `${origin}/`).href);
  }

  // Sans prix, pas d’offre : un produit sans offre reste valide, mais ne
  // promet pas une disponibilité que l’on ne connaît pas.
  if (typeof input.price === 'number') {
    product.offers = {
      '@type': 'Offer',
      url: input.url,
      price: input.price,
      priceCurrency: 'EUR',
      itemCondition: 'https://schema.org/UsedCondition',
      availability: input.sold
        ? 'https://schema.org/SoldOut'
        : 'https://schema.org/InStock',
      seller: {
        '@type': 'LocalBusiness',
        '@id': `${origin}/#atelier`,
        name: site.name,
      },
    };
  }

  return product;
}
