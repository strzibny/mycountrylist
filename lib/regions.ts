// Sub-national regions a list can hold below a country: US states, Canadian provinces and
// territories, Brazilian states, French regions and Chinese provinces. Names are in English.
//
// States are picked per group: a country with regions (the US) has one row per group
// it's in, and each region row belongs to the country row of the same group. Selecting
// a region adds its country to that group; removing the country from a group removes
// its regions in that group. Rows are identified by rowKey(), globe areas by selectionKey().

export interface Region {
  code: string // ISO 3166-2, e.g. 'US-TX'
  name: string
  /** Far from the focus point and tiny (an overseas island): also listed as a button while zoomed in */
  remote?: boolean
}

export const US_STATES: Region[] = [
  { code: 'US-AL', name: 'Alabama' },
  { code: 'US-AK', name: 'Alaska' },
  { code: 'US-AZ', name: 'Arizona' },
  { code: 'US-AR', name: 'Arkansas' },
  { code: 'US-CA', name: 'California' },
  { code: 'US-CO', name: 'Colorado' },
  { code: 'US-CT', name: 'Connecticut' },
  { code: 'US-DE', name: 'Delaware' },
  { code: 'US-DC', name: 'District of Columbia' },
  { code: 'US-FL', name: 'Florida' },
  { code: 'US-GA', name: 'Georgia' },
  { code: 'US-HI', name: 'Hawaii' },
  { code: 'US-ID', name: 'Idaho' },
  { code: 'US-IL', name: 'Illinois' },
  { code: 'US-IN', name: 'Indiana' },
  { code: 'US-IA', name: 'Iowa' },
  { code: 'US-KS', name: 'Kansas' },
  { code: 'US-KY', name: 'Kentucky' },
  { code: 'US-LA', name: 'Louisiana' },
  { code: 'US-ME', name: 'Maine' },
  { code: 'US-MD', name: 'Maryland' },
  { code: 'US-MA', name: 'Massachusetts' },
  { code: 'US-MI', name: 'Michigan' },
  { code: 'US-MN', name: 'Minnesota' },
  { code: 'US-MS', name: 'Mississippi' },
  { code: 'US-MO', name: 'Missouri' },
  { code: 'US-MT', name: 'Montana' },
  { code: 'US-NE', name: 'Nebraska' },
  { code: 'US-NV', name: 'Nevada' },
  { code: 'US-NH', name: 'New Hampshire' },
  { code: 'US-NJ', name: 'New Jersey' },
  { code: 'US-NM', name: 'New Mexico' },
  { code: 'US-NY', name: 'New York' },
  { code: 'US-NC', name: 'North Carolina' },
  { code: 'US-ND', name: 'North Dakota' },
  { code: 'US-OH', name: 'Ohio' },
  { code: 'US-OK', name: 'Oklahoma' },
  { code: 'US-OR', name: 'Oregon' },
  { code: 'US-PA', name: 'Pennsylvania' },
  { code: 'US-RI', name: 'Rhode Island' },
  { code: 'US-SC', name: 'South Carolina' },
  { code: 'US-SD', name: 'South Dakota' },
  { code: 'US-TN', name: 'Tennessee' },
  { code: 'US-TX', name: 'Texas' },
  { code: 'US-UT', name: 'Utah' },
  { code: 'US-VT', name: 'Vermont' },
  { code: 'US-VA', name: 'Virginia' },
  { code: 'US-WA', name: 'Washington' },
  { code: 'US-WV', name: 'West Virginia' },
  { code: 'US-WI', name: 'Wisconsin' },
  { code: 'US-WY', name: 'Wyoming' },
]

// France's 13 regions (Corsica included) and its 5 overseas departments, which are far from
// the mainland and small (Martinique): those are `remote`, also listed as buttons when zoomed in.
export const FRANCE_REGIONS: Region[] = [
  { code: 'FR-ARA', name: 'Auvergne-Rhône-Alpes' },
  { code: 'FR-BFC', name: 'Bourgogne-Franche-Comté' },
  { code: 'FR-BRE', name: 'Brittany' },
  { code: 'FR-CVL', name: 'Centre-Val de Loire' },
  { code: 'FR-COR', name: 'Corsica' },
  { code: 'FR-GES', name: 'Grand Est' },
  { code: 'FR-HDF', name: 'Hauts-de-France' },
  { code: 'FR-IDF', name: 'Île-de-France' },
  { code: 'FR-NOR', name: 'Normandy' },
  { code: 'FR-NAQ', name: 'Nouvelle-Aquitaine' },
  { code: 'FR-OCC', name: 'Occitanie' },
  { code: 'FR-PDL', name: 'Pays de la Loire' },
  { code: 'FR-PAC', name: "Provence-Alpes-Côte d'Azur" },
  { code: 'FR-GP', name: 'Guadeloupe', remote: true },
  { code: 'FR-MQ', name: 'Martinique', remote: true },
  { code: 'FR-GF', name: 'French Guiana', remote: true },
  { code: 'FR-RE', name: 'Réunion', remote: true },
  { code: 'FR-YT', name: 'Mayotte', remote: true },
]

export const CANADA_PROVINCES: Region[] = [
  { code: 'CA-AB', name: 'Alberta' },
  { code: 'CA-BC', name: 'British Columbia' },
  { code: 'CA-MB', name: 'Manitoba' },
  { code: 'CA-NB', name: 'New Brunswick' },
  { code: 'CA-NL', name: 'Newfoundland and Labrador' },
  { code: 'CA-NT', name: 'Northwest Territories' },
  { code: 'CA-NS', name: 'Nova Scotia' },
  { code: 'CA-NU', name: 'Nunavut' },
  { code: 'CA-ON', name: 'Ontario' },
  { code: 'CA-PE', name: 'Prince Edward Island' },
  { code: 'CA-QC', name: 'Quebec' },
  { code: 'CA-SK', name: 'Saskatchewan' },
  { code: 'CA-YT', name: 'Yukon' },
]

// 26 states and the Federal District (Brasília)
export const BRAZIL_STATES: Region[] = [
  { code: 'BR-AC', name: 'Acre' },
  { code: 'BR-AL', name: 'Alagoas' },
  { code: 'BR-AP', name: 'Amapá' },
  { code: 'BR-AM', name: 'Amazonas' },
  { code: 'BR-BA', name: 'Bahia' },
  { code: 'BR-CE', name: 'Ceará' },
  { code: 'BR-DF', name: 'Federal District' },
  { code: 'BR-ES', name: 'Espírito Santo' },
  { code: 'BR-GO', name: 'Goiás' },
  { code: 'BR-MA', name: 'Maranhão' },
  { code: 'BR-MT', name: 'Mato Grosso' },
  { code: 'BR-MS', name: 'Mato Grosso do Sul' },
  { code: 'BR-MG', name: 'Minas Gerais' },
  { code: 'BR-PA', name: 'Pará' },
  { code: 'BR-PB', name: 'Paraíba' },
  { code: 'BR-PR', name: 'Paraná' },
  { code: 'BR-PE', name: 'Pernambuco' },
  { code: 'BR-PI', name: 'Piauí' },
  { code: 'BR-RJ', name: 'Rio de Janeiro' },
  { code: 'BR-RN', name: 'Rio Grande do Norte' },
  { code: 'BR-RS', name: 'Rio Grande do Sul' },
  { code: 'BR-RO', name: 'Rondônia' },
  { code: 'BR-RR', name: 'Roraima' },
  { code: 'BR-SC', name: 'Santa Catarina' },
  { code: 'BR-SP', name: 'São Paulo' },
  { code: 'BR-SE', name: 'Sergipe' },
  { code: 'BR-TO', name: 'Tocantins' },
]

// The 31 divisions of mainland China: 22 provinces, 5 autonomous regions and 4 municipalities.
// Hong Kong, Macau and Taiwan are countries of their own on the globe, so they aren't here.
export const CHINA_REGIONS: Region[] = [
  { code: 'CN-AH', name: 'Anhui' },
  { code: 'CN-BJ', name: 'Beijing' },
  { code: 'CN-CQ', name: 'Chongqing' },
  { code: 'CN-FJ', name: 'Fujian' },
  { code: 'CN-GS', name: 'Gansu' },
  { code: 'CN-GD', name: 'Guangdong' },
  { code: 'CN-GX', name: 'Guangxi' },
  { code: 'CN-GZ', name: 'Guizhou' },
  { code: 'CN-HI', name: 'Hainan' },
  { code: 'CN-HE', name: 'Hebei' },
  { code: 'CN-HL', name: 'Heilongjiang' },
  { code: 'CN-HA', name: 'Henan' },
  { code: 'CN-HB', name: 'Hubei' },
  { code: 'CN-HN', name: 'Hunan' },
  { code: 'CN-NM', name: 'Inner Mongolia' },
  { code: 'CN-JS', name: 'Jiangsu' },
  { code: 'CN-JX', name: 'Jiangxi' },
  { code: 'CN-JL', name: 'Jilin' },
  { code: 'CN-LN', name: 'Liaoning' },
  { code: 'CN-NX', name: 'Ningxia' },
  { code: 'CN-QH', name: 'Qinghai' },
  { code: 'CN-SN', name: 'Shaanxi' },
  { code: 'CN-SD', name: 'Shandong' },
  { code: 'CN-SH', name: 'Shanghai' },
  { code: 'CN-SX', name: 'Shanxi' },
  { code: 'CN-SC', name: 'Sichuan' },
  { code: 'CN-TJ', name: 'Tianjin' },
  { code: 'CN-XZ', name: 'Tibet' },
  { code: 'CN-XJ', name: 'Xinjiang' },
  { code: 'CN-YN', name: 'Yunnan' },
  { code: 'CN-ZJ', name: 'Zhejiang' },
]

export interface RegionCountry {
  /** Singular/plural noun for the UI: "state", "states". */
  noun: [string, string]
  /** GeoJSON with properties { ISO_3166_2, NAME }, built by scripts/build-region-data.mjs (France: build-france-regions.mjs). */
  dataFile: string
  /** Where the camera looks when drilling in: the contiguous part, not the bbox (Alaska crosses the antimeridian). */
  focus: { lng: number; lat: number; distance: number }
  regions: Region[]
  /** Label for the buttons of the `remote` regions while zoomed in, e.g. 'Overseas'. */
  remoteLabel?: string
}

export const REGION_COUNTRIES: Record<string, RegionCountry> = {
  US: {
    noun: ['state', 'states'],
    dataFile: 'us-states.geojson',
    focus: { lng: -98.5, lat: 39.5, distance: 175 },
    regions: US_STATES,
  },
  CA: {
    // Short enough for a list row; 'province' would be wrong for Yukon, Nunavut and the NWT
    noun: ['region', 'regions'],
    dataFile: 'ca-provinces.geojson',
    // The populated south, not the middle of the bbox (which is the Arctic)
    focus: { lng: -96, lat: 56, distance: 195 },
    regions: CANADA_PROVINCES,
  },
  BR: {
    noun: ['state', 'states'],
    dataFile: 'br-states.geojson',
    focus: { lng: -52, lat: -14, distance: 185 },
    regions: BRAZIL_STATES,
  },
  FR: {
    noun: ['region', 'regions'],
    dataFile: 'fr-regions.geojson',
    focus: { lng: 2.5, lat: 46.3, distance: 130 },
    regions: FRANCE_REGIONS,
    remoteLabel: 'Overseas',
  },
  CN: {
    // 'province' would be wrong for the municipalities and autonomous regions
    noun: ['region', 'regions'],
    dataFile: 'cn-regions.geojson',
    focus: { lng: 104, lat: 35.5, distance: 185 },
    regions: CHINA_REGIONS,
  },
}

const REGIONS_BY_CODE = new Map(
  Object.values(REGION_COUNTRIES).flatMap((c) => c.regions.map((r) => [r.code, r] as const)),
)

export function hasRegions(countryCode: string) {
  return countryCode in REGION_COUNTRIES
}

export function findRegion(regionCode: string): Region | null {
  return REGIONS_BY_CODE.get(regionCode) ?? null
}

/** 'US-TX' -> 'US' */
export function regionParent(regionCode: string) {
  return regionCode.split('-')[0]
}

export function isRegionKey(key: string) {
  return key.includes('-')
}

interface Keyed {
  country_code: string
  region_code?: string | null
  group_id?: string | null
}

/** Globe key: 'FR', 'US', 'US-TX'. Not unique per row: a country (and a state) can be in several groups. */
export function selectionKey(s: Keyed) {
  return s.region_code || s.country_code
}

/**
 * Row identity. A country has one row per group it's in, and so do its regions:
 * 'FR@<group>', 'US@<group>', 'US-TX@<group>'; 'FR@' outside any group.
 */
export function rowKeyOf(countryCode: string, regionCode: string | null | undefined, groupId: string | null | undefined) {
  return `${regionCode || countryCode}@${groupId ?? ''}`
}

export function rowKey(s: Keyed) {
  return rowKeyOf(s.country_code, s.region_code, s.group_id)
}

/** Remove a row by rowKey; removing a country also removes its regions in the same group. */
export function removeSelection<T extends Keyed>(list: T[], key: string): T[] {
  const row = list.find((s) => rowKey(s) === key)
  if (!row) return list
  if (row.region_code) return list.filter((s) => s !== row)
  return list.filter((s) => !(s.country_code === row.country_code && (s.group_id ?? null) === (row.group_id ?? null)))
}

/** Number of distinct countries, not counting region rows (a country in two groups counts once). */
export function countCountries(list: Keyed[]) {
  return new Set(list.filter((s) => !s.region_code).map((s) => s.country_code)).size
}

export function regionNoun(countryCode: string, count: number) {
  const noun = REGION_COUNTRIES[countryCode]?.noun ?? ['region', 'regions']
  return `${count} ${count === 1 ? noun[0] : noun[1]}`
}
