import type { League } from "@/lib/types";

const COUNTRY_FLAG_CODES: Record<string, string> = {
  algeria: "dz",
  argentina: "ar",
  australia: "au",
  austria: "at",
  belgium: "be",
  "bosnia and herzegovina": "ba",
  brazil: "br",
  canada: "ca",
  "cape verde": "cv",
  colombia: "co",
  croatia: "hr",
  "czech republic": "cz",
  "dr congo": "cd",
  ecuador: "ec",
  egypt: "eg",
  england: "gb-eng",
  france: "fr",
  germany: "de",
  ghana: "gh",
  haiti: "ht",
  iran: "ir",
  iraq: "iq",
  "ivory coast": "ci",
  japan: "jp",
  jordan: "jo",
  mexico: "mx",
  morocco: "ma",
  netherlands: "nl",
  "new zealand": "nz",
  norway: "no",
  panama: "pa",
  paraguay: "py",
  portugal: "pt",
  qatar: "qa",
  "saudi arabia": "sa",
  scotland: "gb-sct",
  senegal: "sn",
  "south africa": "za",
  "south korea": "kr",
  spain: "es",
  sweden: "se",
  switzerland: "ch",
  tunisia: "tn",
  turkey: "tr",
  "united states": "us",
  uruguay: "uy",
  uzbekistan: "uz",
  "curaçao": "cw",
  curacao: "cw",
  international: "un",
  italy: "it",
  europe: "eu",
};

export function getCountryFlagUrl(countryName?: string | null) {
  if (!countryName) return null;

  const flagCode = COUNTRY_FLAG_CODES[countryName.trim().toLowerCase()];
  if (!flagCode) return null;

  return `https://flagcdn.com/${flagCode}.svg`;
}

export function getLeagueFlagUrl(league?: Pick<League, "country"> | null) {
  if (!league?.country) return null;

  return getCountryFlagUrl(league.country);
}
