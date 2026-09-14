export type Company = {
  rank: number;
  slug: string;
  name: string;
  country: string;
  countryCode: string;
  sector: string;
  originScore: number;
  promotionScore: number;
  verifiedSpend: number;
  movement: number;
  founded: number;
  summary: string;
};

export const companies: Company[] = [
  { rank: 1, slug: "northstar-works", name: "Northstar Works", country: "United States", countryCode: "US", sector: "Technology", originScore: 98.42, promotionScore: 96.8, verifiedSpend: 480000, movement: 1, founded: 2018, summary: "A product engineering company building calm, durable tools for modern teams." },
  { rank: 2, slug: "aurelia-motors", name: "Aurelia Motors", country: "Germany", countryCode: "DE", sector: "Mobility", originScore: 96.08, promotionScore: 91.4, verifiedSpend: 415000, movement: 0, founded: 2014, summary: "Electric mobility shaped around long-distance comfort and repairable design." },
  { rank: 3, slug: "common-ground", name: "Common Ground", country: "United Kingdom", countryCode: "GB", sector: "Consumer", originScore: 94.76, promotionScore: 93.2, verifiedSpend: 438000, movement: 4, founded: 2020, summary: "Everyday home products made through a network of independent British makers." },
  { rank: 4, slug: "sora-systems", name: "Sora Systems", country: "Japan", countryCode: "JP", sector: "Technology", originScore: 92.11, promotionScore: 86.7, verifiedSpend: 322000, movement: -1, founded: 2011, summary: "Precision workplace hardware and software designed for focus." },
  { rank: 5, slug: "atelier-n7", name: "Atelier N°7", country: "France", countryCode: "FR", sector: "Luxury", originScore: 89.63, promotionScore: 88.9, verifiedSpend: 350000, movement: 2, founded: 2007, summary: "A Paris studio pairing traditional leather craft with contemporary industrial form." },
  { rank: 6, slug: "verdant-grid", name: "Verdant Grid", country: "Denmark", countryCode: "DK", sector: "Energy", originScore: 87.95, promotionScore: 79.1, verifiedSpend: 248000, movement: 3, founded: 2016, summary: "Distributed energy software for cities, campuses and commercial buildings." },
  { rank: 7, slug: "kinship-foods", name: "Kinship Foods", country: "Canada", countryCode: "CA", sector: "Food", originScore: 85.72, promotionScore: 82.6, verifiedSpend: 270000, movement: -2, founded: 2019, summary: "A modern pantry brand working directly with regional growers." },
  { rank: 8, slug: "nova-health", name: "Nova Health", country: "Switzerland", countryCode: "CH", sector: "Healthcare", originScore: 83.49, promotionScore: 75.3, verifiedSpend: 205000, movement: 0, founded: 2012, summary: "Preventive health services combining local clinical teams with simple digital access." },
];

export const countryStandings = [
  { rank: 1, name: "United States", code: "US", companies: 18, score: 91.72 },
  { rank: 2, name: "Germany", code: "DE", companies: 14, score: 89.81 },
  { rank: 3, name: "United Kingdom", code: "GB", companies: 16, score: 88.45 },
  { rank: 4, name: "Japan", code: "JP", companies: 11, score: 86.34 },
  { rank: 5, name: "France", code: "FR", companies: 13, score: 84.92 },
  { rank: 6, name: "Denmark", code: "DK", companies: 7, score: 82.18 },
];

export const sectorStandings = [
  { rank: 1, name: "Technology", companies: 24, leader: "Northstar Works", score: 93.06 },
  { rank: 2, name: "Mobility", companies: 12, leader: "Aurelia Motors", score: 90.82 },
  { rank: 3, name: "Consumer", companies: 19, leader: "Common Ground", score: 88.77 },
  { rank: 4, name: "Luxury", companies: 9, leader: "Atelier N°7", score: 86.41 },
  { rank: 5, name: "Energy", companies: 11, leader: "Verdant Grid", score: 83.65 },
  { rank: 6, name: "Healthcare", companies: 15, leader: "Nova Health", score: 81.20 },
];

export const formatSpend = (value: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
