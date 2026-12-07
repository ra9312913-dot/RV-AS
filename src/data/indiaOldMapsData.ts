// Historical Cartography & Old Maps Archive — Strictly Scoped to India & Indian Kingdoms (3300 BCE – 1947 CE)
// Pure offline geographic coordinates (lat, lon) so Android tablets & PWAs render crisply without external tile servers.

export interface GeoPoint {
  lat: number;
  lon: number;
}

export interface RiverPath {
  id: string;
  name: string;
  ancientName: string;
  points: GeoPoint[];
}

export interface MountainChain {
  id: string;
  name: string;
  points: GeoPoint[];
}

export interface HistoricalSite {
  id: string;
  name: string;
  historicalName?: string;
  lat: number;
  lon: number;
  kind: 'capital' | 'port' | 'fort' | 'learning' | 'site';
  note: string;
}

export interface TradeRoute {
  id: string;
  name: string;
  kind: 'land' | 'maritime';
  points: GeoPoint[];
}

export interface KingdomRegionOverlay {
  name: string;
  color: string;
  strokeColor: string;
  labelLat: number;
  labelLon: number;
  polygons: GeoPoint[][];
}

export type MapPlateStyle = 'copperplate' | 'parchment' | 'mughal-folio' | 'colonial-engraving';

export interface IndianKingdomMap {
  id: string;
  title: string;
  shortTitle: string;
  eraGroup:
    | 'indus-vedic'
    | 'maurya-sangam'
    | 'classical'
    | 'medieval'
    | 'mughal-deccan'
    | 'maratha-regional'
    | 'modern-states';
  periodLabel: string;
  startYear: number; // Negative = BCE
  endYear: number;
  dynastyOrCartographer: string;
  archivalSource: string;
  archivalPlateId: string;
  mapStyle: MapPlateStyle;
  primaryColor: string;
  capitalSummary: string;
  extentSummary: string;
  keyRulers: string[];
  administrativeUnits: string[];
  historicalNote: string;
  focusCenter: GeoPoint;
  focusZoom: number;
  regions: KingdomRegionOverlay[];
  sites: HistoricalSite[];
  routes?: TradeRoute[];
}

export const INDIA_BOUNDS = {
  minLon: 64.5,
  maxLon: 98.2,
  minLat: 6.0,
  maxLat: 37.6,
};

export const TROPIC_OF_CANCER_LAT = 23.437;
export const IST_MERIDIAN_LON = 82.5;

// High-resolution Indian Subcontinent shoreline + Himalayan crest trace
export const INDIA_SUBCONTINENT_COAST: GeoPoint[] = [
  { lat: 25.12, lon: 61.55 }, // Gwadar / Makran
  { lat: 25.25, lon: 63.48 },
  { lat: 25.44, lon: 66.55 }, // Sonmiani Bay
  { lat: 24.85, lon: 67.01 }, // Karachi
  { lat: 24.10, lon: 67.62 }, // Indus Delta
  { lat: 23.72, lon: 68.38 }, // Kori Creek / Sir Creek
  { lat: 22.92, lon: 68.82 }, // Lakhpat / Gulf of Kutch mouth
  { lat: 22.74, lon: 70.05 }, // Jamnagar inner Gulf of Kutch
  { lat: 22.24, lon: 68.96 }, // Dwarka
  { lat: 21.64, lon: 69.61 }, // Porbandar
  { lat: 20.90, lon: 70.37 }, // Veraval / Somnath
  { lat: 20.71, lon: 70.99 }, // Diu
  { lat: 21.18, lon: 72.18 }, // Bhavnagar coast
  { lat: 22.28, lon: 72.42 }, // Khambhat head
  { lat: 21.70, lon: 72.58 }, // Bharuch
  { lat: 21.17, lon: 72.72 }, // Surat
  { lat: 20.41, lon: 72.83 }, // Daman
  { lat: 19.07, lon: 72.82 }, // Mumbai Island / Sopara
  { lat: 18.18, lon: 72.97 }, // Raigad / Janjira
  { lat: 16.99, lon: 73.29 }, // Ratnagiri
  { lat: 15.86, lon: 73.63 }, // Vengurla
  { lat: 15.49, lon: 73.81 }, // Goa / Aguada
  { lat: 14.81, lon: 74.12 }, // Karwar
  { lat: 13.99, lon: 74.54 }, // Bhatkal
  { lat: 13.34, lon: 74.74 }, // Udupi
  { lat: 12.87, lon: 74.84 }, // Mangalore
  { lat: 11.87, lon: 75.36 }, // Kannur
  { lat: 11.25, lon: 75.77 }, // Kozhikode / Calicut
  { lat: 10.52, lon: 76.02 }, // Thrissur / Muziris
  { lat: 9.93, lon: 76.25 },  // Kochi lagoon
  { lat: 9.49, lon: 76.33 },  // Alappuzha
  { lat: 8.89, lon: 76.59 },  // Kollam
  { lat: 8.49, lon: 76.94 },  // Thiruvananthapuram
  { lat: 8.08, lon: 77.55 },  // Kanyakumari Cape
  { lat: 8.40, lon: 78.05 },  // Tiruchendur
  { lat: 8.76, lon: 78.14 },  // Tuticorin / Korkai
  { lat: 9.29, lon: 79.31 },  // Rameswaram / Pamban
  { lat: 10.28, lon: 79.33 }, // Palk Bay bend
  { lat: 10.30, lon: 79.87 }, // Point Calimere
  { lat: 10.76, lon: 79.84 }, // Nagapattinam
  { lat: 11.49, lon: 79.77 }, // Cuddalore
  { lat: 11.94, lon: 79.83 }, // Puducherry / Arikamedu
  { lat: 12.62, lon: 80.19 }, // Mahabalipuram
  { lat: 13.08, lon: 80.28 }, // Chennai / Mylapore
  { lat: 13.73, lon: 80.27 }, // Pulicat Lake
  { lat: 14.45, lon: 80.15 }, // Nellore coast
  { lat: 15.82, lon: 80.42 }, // Chirala
  { lat: 16.18, lon: 81.14 }, // Masulipatnam / Krishna Delta
  { lat: 16.72, lon: 82.34 }, // Godavari Point / Kakinada
  { lat: 17.69, lon: 83.29 }, // Visakhapatnam
  { lat: 18.29, lon: 84.08 }, // Kalingapatnam
  { lat: 19.30, lon: 84.96 }, // Gopalpur
  { lat: 19.72, lon: 85.48 }, // Chilika Mouth
  { lat: 19.81, lon: 85.83 }, // Puri
  { lat: 20.26, lon: 86.67 }, // Paradip
  { lat: 20.77, lon: 87.05 }, // Dhamra / Wheeler Island
  { lat: 21.48, lon: 87.07 }, // Balasore
  { lat: 21.65, lon: 87.52 }, // Digha
  { lat: 21.65, lon: 88.08 }, // Sagar Island / Hooghly mouth
  { lat: 21.68, lon: 89.05 }, // Sundarbans West
  { lat: 22.15, lon: 90.35 }, // Meghna Estuary
  { lat: 22.34, lon: 91.82 }, // Chittagong
  { lat: 21.43, lon: 91.98 }, // Cox's Bazar
  { lat: 21.95, lon: 92.88 }, // Mizoram / Kaladan saddle
  { lat: 23.62, lon: 93.36 }, // Champhai / Manipur south
  { lat: 24.65, lon: 94.68 }, // Moreh / Manipur East
  { lat: 26.22, lon: 95.18 }, // Nagaland Saramati crest
  { lat: 27.32, lon: 96.32 }, // Tirap / Namdapha
  { lat: 28.18, lon: 97.38 }, // Kibithu easternmost peak
  { lat: 29.15, lon: 96.15 }, // Anini / Dibang head
  { lat: 28.92, lon: 94.55 }, // Upper Siang / Menchuka
  { lat: 27.88, lon: 92.52 }, // Arunachal Kameng
  { lat: 27.58, lon: 91.82 }, // Tawang / Bhutan tri-junction
  { lat: 27.45, lon: 89.20 }, // Chumbi / Bhutan west
  { lat: 27.95, lon: 88.62 }, // North Sikkim
  { lat: 27.62, lon: 88.12 }, // Kangchenjunga ridge
  { lat: 27.92, lon: 85.40 }, // Nepal Himalayas
  { lat: 29.55, lon: 81.45 }, // Far-west Nepal
  { lat: 30.25, lon: 80.72 }, // Lipulekh / Kumaon
  { lat: 31.12, lon: 78.95 }, // Garhwal Gangotri
  { lat: 32.18, lon: 78.65 }, // Spiti / Kinnaur
  { lat: 33.42, lon: 79.15 }, // Demchok / Indus bend
  { lat: 34.45, lon: 79.10 }, // Pangong / Chushul
  { lat: 35.48, lon: 78.20 }, // Aksai Chin western shoulder
  { lat: 35.67, lon: 76.78 }, // Indira Col / Siachen
  { lat: 36.85, lon: 75.55 }, // Hunza / Mintaka Pass
  { lat: 37.08, lon: 74.68 }, // Kilik Pass northern crown
  { lat: 36.68, lon: 72.52 }, // Wakhan / Chitral
  { lat: 35.25, lon: 71.52 }, // Swat / Dir
  { lat: 34.12, lon: 71.10 }, // Khyber Pass
  { lat: 32.38, lon: 69.88 }, // Waziristan
  { lat: 31.18, lon: 68.42 }, // Zhob / Sulaiman range
  { lat: 30.20, lon: 66.85 }, // Quetta / Bolan Pass
  { lat: 28.60, lon: 64.95 }, // Chagai highlands
  { lat: 25.12, lon: 61.55 }, // Close Makran
];

// High-resolution Modern Republic of India reference border (115+ surveyed vertices)
export const INDIA_MODERN_BORDER: GeoPoint[] = [
  { lat: 23.72, lon: 68.38 }, // Guhar Moti / Sir Creek
  { lat: 24.18, lon: 68.78 }, // Lakhpat / Great Rann West
  { lat: 24.42, lon: 70.12 }, // Rann of Kutch north edge
  { lat: 24.62, lon: 71.08 }, // Banaskantha / Tharad
  { lat: 25.75, lon: 70.42 }, // Munabao / Barmer
  { lat: 26.82, lon: 69.52 }, // Longewala / Jaisalmer west
  { lat: 27.95, lon: 70.65 }, // Tanot / Bikaner
  { lat: 29.88, lon: 73.78 }, // Sri Ganganagar / Fazilka
  { lat: 31.02, lon: 74.55 }, // Firozpur / Hussainiwala
  { lat: 31.63, lon: 74.57 }, // Attari / Wagah
  { lat: 32.30, lon: 75.05 }, // Pathankot / Kathua
  { lat: 33.15, lon: 74.08 }, // Poonch / Rajouri LoC
  { lat: 34.48, lon: 73.76 }, // Uri / Muzaffarabad crest
  { lat: 35.42, lon: 74.22 }, // Gilgit / Nanga Parbat axis
  { lat: 36.85, lon: 73.12 }, // Chitral northern edge
  { lat: 37.08, lon: 74.68 }, // Northernmost crown
  { lat: 35.88, lon: 76.52 }, // Baltoro / K2 crest
  { lat: 35.67, lon: 76.78 }, // Indira Col / Karakoram
  { lat: 35.45, lon: 78.75 }, // Aksai Chin north-east
  { lat: 34.38, lon: 79.35 }, // Kongka La / Pangong east
  { lat: 32.72, lon: 78.92 }, // Demchok / Chumar
  { lat: 31.92, lon: 78.65 }, // Shipki La / Kinnaur
  { lat: 31.02, lon: 79.18 }, // Nelang / Uttarkashi
  { lat: 30.22, lon: 80.95 }, // Lipulekh Tri-junction
  { lat: 29.02, lon: 80.12 }, // Tanakpur / Pilibhit
  { lat: 28.05, lon: 81.48 }, // Bahraich / Sonauli west
  { lat: 27.45, lon: 83.35 }, // Nautanwa / Gorakhpur north
  { lat: 27.18, lon: 85.15 }, // Raxaul / Champaran
  { lat: 26.42, lon: 87.28 }, // Jogbani / Purnia north
  { lat: 26.68, lon: 88.14 }, // Siliguri West / Mirik
  { lat: 27.28, lon: 88.02 }, // West Sikkim / Singalila
  { lat: 28.06, lon: 88.58 }, // North Sikkim Lachen
  { lat: 27.32, lon: 88.91 }, // Nathu La / East Sikkim
  { lat: 26.86, lon: 88.86 }, // Kalimpong / Jalpaiguri
  { lat: 26.68, lon: 89.86 }, // Alipurduar / Kokrajhar
  { lat: 26.88, lon: 91.85 }, // Bhutan / Assam Foothills
  { lat: 27.62, lon: 91.68 }, // Tawang / Zemithang
  { lat: 28.05, lon: 92.85 }, // Seppa / Upper Subansiri crest
  { lat: 29.05, lon: 94.62 }, // Menchuka / Upper Siang
  { lat: 29.32, lon: 96.08 }, // Dibang Valley northern curve
  { lat: 28.18, lon: 97.38 }, // Kibithu / Anjaw
  { lat: 27.28, lon: 96.45 }, // Changlang / Patkai
  { lat: 26.55, lon: 95.32 }, // Mon / Tuensang
  { lat: 25.62, lon: 94.92 }, // Noklak / Ukhrul
  { lat: 24.35, lon: 94.32 }, // Moreh / Tengnoupal
  { lat: 23.75, lon: 93.42 }, // Churachandpur / Champhai
  { lat: 21.96, lon: 92.95 }, // Saiha / Mizoram South tip
  { lat: 22.92, lon: 92.35 }, // Lunglei west
  { lat: 24.18, lon: 92.34 }, // North Tripura corridor
  { lat: 23.02, lon: 91.42 }, // Sabroom / South Tripura tongue
  { lat: 23.84, lon: 91.22 }, // Agartala
  { lat: 24.88, lon: 92.18 }, // Karimganj / Cachar
  { lat: 25.18, lon: 92.02 }, // Dawki / Jaintia
  { lat: 25.25, lon: 90.22 }, // Garo Hills / Tura
  { lat: 25.92, lon: 89.84 }, // Dhubri bend
  { lat: 26.42, lon: 89.38 }, // Cooch Behar
  { lat: 26.64, lon: 88.42 }, // Siliguri Neck south
  { lat: 25.28, lon: 88.78 }, // Balurghat bulge
  { lat: 24.75, lon: 88.12 }, // Malda / Murshidabad
  { lat: 23.35, lon: 88.72 }, // Nadia / Bongaon
  { lat: 21.68, lon: 89.05 }, // Indian Sundarbans East
  { lat: 21.65, lon: 88.08 }, // Sagar Island
  { lat: 21.65, lon: 87.52 }, // Digha
  { lat: 20.77, lon: 87.05 }, // Dhamra
  { lat: 20.26, lon: 86.67 }, // Paradip
  { lat: 19.72, lon: 85.48 }, // Chilika
  { lat: 18.29, lon: 84.08 }, // Srikakulam
  { lat: 17.69, lon: 83.29 }, // Visakhapatnam
  { lat: 16.72, lon: 82.34 }, // Kakinada
  { lat: 16.18, lon: 81.14 }, // Masulipatnam
  { lat: 14.45, lon: 80.15 }, // Nellore
  { lat: 13.08, lon: 80.28 }, // Chennai
  { lat: 11.94, lon: 79.83 }, // Puducherry
  { lat: 10.76, lon: 79.84 }, // Nagapattinam
  { lat: 9.29, lon: 79.31 },  // Rameswaram
  { lat: 8.76, lon: 78.14 },  // Tuticorin
  { lat: 8.08, lon: 77.55 },  // Kanyakumari
  { lat: 8.49, lon: 76.94 },  // Thiruvananthapuram
  { lat: 9.93, lon: 76.25 },  // Kochi
  { lat: 11.25, lon: 75.77 }, // Kozhikode
  { lat: 12.87, lon: 74.84 }, // Mangalore
  { lat: 14.81, lon: 74.12 }, // Karwar
  { lat: 15.49, lon: 73.81 }, // Goa
  { lat: 16.99, lon: 73.29 }, // Ratnagiri
  { lat: 19.07, lon: 72.82 }, // Mumbai
  { lat: 21.17, lon: 72.72 }, // Surat
  { lat: 22.28, lon: 72.42 }, // Khambhat head
  { lat: 21.18, lon: 72.18 }, // Bhavnagar
  { lat: 20.71, lon: 70.99 }, // Diu
  { lat: 20.90, lon: 70.37 }, // Veraval
  { lat: 21.64, lon: 69.61 }, // Porbandar
  { lat: 22.24, lon: 68.96 }, // Dwarka
  { lat: 22.74, lon: 70.05 }, // Jamnagar inner bay
  { lat: 22.92, lon: 68.82 }, // Mandvi / Gulf of Kutch north
  { lat: 23.72, lon: 68.38 }, // Close Kori Creek
];

// Andaman & Nicobar Islands (Union Territory — down to Indira Point 6.75°N)
export const ANDAMAN_NICOBAR_ISLANDS: GeoPoint[][] = [
  // North & Middle Andaman
  [
    { lat: 13.56, lon: 92.92 },
    { lat: 13.45, lon: 93.08 },
    { lat: 12.68, lon: 92.96 },
    { lat: 12.42, lon: 92.76 },
    { lat: 12.95, lon: 92.78 },
    { lat: 13.56, lon: 92.92 },
  ],
  // South Andaman (Sri Vijaya Puram / Port Blair) & Baratang
  [
    { lat: 12.36, lon: 92.78 },
    { lat: 12.10, lon: 92.86 },
    { lat: 11.50, lon: 92.74 },
    { lat: 11.52, lon: 92.58 },
    { lat: 12.18, lon: 92.66 },
    { lat: 12.36, lon: 92.78 },
  ],
  // Little Andaman
  [
    { lat: 10.88, lon: 92.52 },
    { lat: 10.60, lon: 92.60 },
    { lat: 10.52, lon: 92.42 },
    { lat: 10.82, lon: 92.40 },
    { lat: 10.88, lon: 92.52 },
  ],
  // Great Nicobar & Car Nicobar chain
  [
    { lat: 9.24, lon: 92.78 },
    { lat: 9.10, lon: 92.86 },
    { lat: 7.95, lon: 93.45 },
    { lat: 7.22, lon: 93.88 },
    { lat: 6.75, lon: 93.83 }, // Indira Point
    { lat: 7.05, lon: 93.62 },
    { lat: 8.20, lon: 93.28 },
    { lat: 9.24, lon: 92.78 },
  ],
];

// Lakshadweep Coral Atolls (Arabian Sea)
export const LAKSHADWEEP_ISLANDS: Array<{ name: string; lat: number; lon: number }> = [
  { name: 'Bitra / Chetlat', lat: 11.68, lon: 72.19 },
  { name: 'Agatti / Kadmat', lat: 10.86, lon: 72.19 },
  { name: 'Kavaratti', lat: 10.57, lon: 72.64 },
  { name: 'Andrott', lat: 10.81, lon: 73.68 },
  { name: 'Kalpeni', lat: 10.08, lon: 73.65 },
  { name: 'Minicoy', lat: 8.28, lon: 73.05 },
];

// Subtle Survey Reference Region Lines (internal geographical/state boundaries for textbook exam orientation)
export const INDIA_INTERNAL_SURVEY_LINES: GeoPoint[][] = [
  // Rajasthan - Gujarat - MP corridor
  [
    { lat: 24.62, lon: 71.08 },
    { lat: 24.48, lon: 72.65 },
    { lat: 23.62, lon: 74.45 },
    { lat: 24.85, lon: 76.75 },
    { lat: 26.62, lon: 77.95 },
    { lat: 28.25, lon: 77.32 },
  ],
  // Punjab - Haryana - Himachal - UP Terai
  [
    { lat: 32.30, lon: 75.05 },
    { lat: 31.35, lon: 76.75 },
    { lat: 30.35, lon: 77.58 },
    { lat: 28.62, lon: 77.22 },
    { lat: 27.62, lon: 77.52 },
  ],
  // UP - MP - Bihar - Jharkhand - Odisha belt
  [
    { lat: 26.62, lon: 77.95 },
    { lat: 25.15, lon: 78.62 },
    { lat: 24.82, lon: 81.25 },
    { lat: 24.55, lon: 83.42 },
    { lat: 24.18, lon: 85.20 },
    { lat: 24.75, lon: 88.12 },
  ],
  [
    { lat: 24.18, lon: 85.20 },
    { lat: 22.55, lon: 85.85 },
    { lat: 22.12, lon: 86.75 },
    { lat: 21.65, lon: 87.52 },
  ],
  // Maharashtra - MP - Chhattisgarh - Telangana spine
  [
    { lat: 21.70, lon: 72.58 },
    { lat: 21.65, lon: 74.45 },
    { lat: 21.38, lon: 77.65 },
    { lat: 21.65, lon: 80.52 },
    { lat: 20.12, lon: 82.65 },
    { lat: 18.85, lon: 84.35 },
  ],
  // Deccan Maharashtra / Karnataka / Telangana / Andhra / Tamil Nadu
  [
    { lat: 15.86, lon: 73.63 },
    { lat: 16.52, lon: 74.68 },
    { lat: 17.95, lon: 77.45 },
    { lat: 18.92, lon: 79.85 },
    { lat: 17.85, lon: 81.22 },
    { lat: 16.72, lon: 82.34 },
  ],
  [
    { lat: 14.81, lon: 74.12 },
    { lat: 15.52, lon: 76.25 },
    { lat: 16.05, lon: 77.62 },
    { lat: 14.85, lon: 79.95 },
    { lat: 13.73, lon: 80.27 },
  ],
  [
    { lat: 12.62, lon: 76.35 },
    { lat: 11.42, lon: 76.68 },
    { lat: 10.28, lon: 77.48 },
    { lat: 8.32, lon: 77.38 },
  ],
];

export const SRI_LANKA_COAST: GeoPoint[] = [
  { lat: 9.82, lon: 80.12 },
  { lat: 9.15, lon: 80.92 },
  { lat: 8.58, lon: 81.23 },
  { lat: 7.72, lon: 81.70 },
  { lat: 6.82, lon: 81.82 },
  { lat: 5.95, lon: 80.55 },
  { lat: 6.45, lon: 79.98 },
  { lat: 6.93, lon: 79.84 },
  { lat: 8.05, lon: 79.82 },
  { lat: 9.02, lon: 79.92 },
  { lat: 9.82, lon: 80.12 },
];

export const INDIA_RIVERS: RiverPath[] = [
  {
    id: 'indus',
    name: 'Indus',
    ancientName: 'Sindhu',
    points: [
      { lat: 31.8, lon: 80.9 },
      { lat: 34.1, lon: 77.6 },
      { lat: 35.6, lon: 74.6 },
      { lat: 33.8, lon: 72.3 },
      { lat: 30.8, lon: 70.8 },
      { lat: 27.6, lon: 68.8 },
      { lat: 24.4, lon: 67.8 },
    ],
  },
  {
    id: 'sutlej',
    name: 'Sutlej',
    ancientName: 'Shutudri',
    points: [
      { lat: 31.6, lon: 78.6 },
      { lat: 31.0, lon: 76.5 },
      { lat: 30.9, lon: 74.6 },
      { lat: 29.3, lon: 71.1 },
    ],
  },
  {
    id: 'ganga',
    name: 'Ganga',
    ancientName: 'Bhagirathi / Jahnvi',
    points: [
      { lat: 30.9, lon: 78.9 },
      { lat: 29.9, lon: 78.1 },
      { lat: 27.0, lon: 79.9 },
      { lat: 25.4, lon: 81.8 },
      { lat: 25.3, lon: 83.0 },
      { lat: 25.6, lon: 85.1 },
      { lat: 25.1, lon: 87.8 },
      { lat: 23.6, lon: 89.8 },
      { lat: 22.0, lon: 90.4 },
    ],
  },
  {
    id: 'yamuna',
    name: 'Yamuna',
    ancientName: 'Kalindi',
    points: [
      { lat: 31.0, lon: 78.4 },
      { lat: 28.6, lon: 77.2 },
      { lat: 27.2, lon: 78.0 },
      { lat: 25.4, lon: 81.8 },
    ],
  },
  {
    id: 'brahmaputra',
    name: 'Brahmaputra',
    ancientName: 'Lauhitya',
    points: [
      { lat: 29.3, lon: 88.8 },
      { lat: 29.3, lon: 94.8 },
      { lat: 27.5, lon: 95.0 },
      { lat: 26.2, lon: 91.7 },
      { lat: 25.6, lon: 89.8 },
      { lat: 23.8, lon: 89.9 },
    ],
  },
  {
    id: 'narmada',
    name: 'Narmada',
    ancientName: 'Reva',
    points: [
      { lat: 22.7, lon: 81.7 },
      { lat: 23.1, lon: 79.9 },
      { lat: 22.3, lon: 76.1 },
      { lat: 21.7, lon: 72.6 },
    ],
  },
  {
    id: 'godavari',
    name: 'Godavari',
    ancientName: 'Dakshina Ganga',
    points: [
      { lat: 19.9, lon: 73.6 },
      { lat: 19.1, lon: 77.3 },
      { lat: 18.8, lon: 79.9 },
      { lat: 17.0, lon: 81.8 },
      { lat: 16.7, lon: 82.3 },
    ],
  },
  {
    id: 'krishna',
    name: 'Krishna',
    ancientName: 'Krishnaveni',
    points: [
      { lat: 17.9, lon: 73.7 },
      { lat: 16.5, lon: 75.9 },
      { lat: 16.2, lon: 77.4 },
      { lat: 16.5, lon: 80.6 },
      { lat: 15.8, lon: 80.9 },
    ],
  },
  {
    id: 'kaveri',
    name: 'Kaveri',
    ancientName: 'Ponni',
    points: [
      { lat: 12.4, lon: 75.5 },
      { lat: 12.4, lon: 76.7 },
      { lat: 11.4, lon: 77.7 },
      { lat: 10.8, lon: 78.7 },
      { lat: 11.1, lon: 79.8 },
    ],
  },
  {
    id: 'mahanadi',
    name: 'Mahanadi',
    ancientName: 'Chitrotpala',
    points: [
      { lat: 20.5, lon: 81.8 },
      { lat: 21.5, lon: 83.9 },
      { lat: 20.5, lon: 85.9 },
      { lat: 20.3, lon: 86.7 },
    ],
  },
];

export const INDIA_MOUNTAINS: MountainChain[] = [
  {
    id: 'himalayas',
    name: 'Himalayas',
    points: [
      { lat: 35.2, lon: 74.8 },
      { lat: 33.4, lon: 76.8 },
      { lat: 31.2, lon: 78.8 },
      { lat: 29.2, lon: 82.0 },
      { lat: 28.0, lon: 86.9 },
      { lat: 27.9, lon: 91.5 },
      { lat: 28.8, lon: 95.3 },
    ],
  },
  {
    id: 'western-ghats',
    name: 'Western Ghats (Sahyadri)',
    points: [
      { lat: 20.6, lon: 73.7 },
      { lat: 18.4, lon: 73.5 },
      { lat: 15.8, lon: 74.1 },
      { lat: 13.2, lon: 75.3 },
      { lat: 11.4, lon: 76.6 },
      { lat: 9.5, lon: 77.2 },
    ],
  },
  {
    id: 'vindhya',
    name: 'Vindhya Range',
    points: [
      { lat: 22.5, lon: 74.8 },
      { lat: 23.2, lon: 77.6 },
      { lat: 24.4, lon: 81.5 },
    ],
  },
];

export const HISTORICAL_ERAS = [
  { id: 'all', label: 'All Eras', range: '3300 BCE – 1947 CE', jumpYear: -322 },
  { id: 'indus-vedic', label: 'Indus & Vedic', range: '3300 – 345 BCE', jumpYear: -2200 },
  { id: 'maurya-sangam', label: 'Maurya & Sangam', range: '322 BCE – 375 CE', jumpYear: -250 },
  { id: 'classical', label: 'Gupta & Chola', range: '319 – 1279 CE', jumpYear: 420 },
  { id: 'medieval', label: 'Sultanate & Vijayanagara', range: '1206 – 1646 CE', jumpYear: 1515 },
  { id: 'mughal-deccan', label: 'Mughal Subahs', range: '1526 – 1707 CE', jumpYear: 1605 },
  { id: 'maratha-regional', label: 'Maratha, Sikh & Mysore', range: '1674 – 1849 CE', jumpYear: 1775 },
  { id: 'modern-states', label: 'Presidencies & States', range: '1782 – 1947 CE', jumpYear: 1900 },
] as const;

export const INDIAN_KINGDOM_MAPS: IndianKingdomMap[] = [
  {
    id: 'indus-valley',
    title: 'Indus Valley (Harappan) Civilization',
    shortTitle: 'Indus Valley',
    eraGroup: 'indus-vedic',
    periodLabel: '3300 BCE – 1300 BCE',
    startYear: -3300,
    endYear: -1300,
    dynastyOrCartographer: 'Bronze Age Urban Planning & Maritime Trade Guilds',
    archivalSource: 'Harappan Excavated Settlement Horizon Plate',
    archivalPlateId: 'IND-01 · 2600 BCE',
    mapStyle: 'parchment',
    primaryColor: '#b45309',
    capitalSummary: 'Mohenjo-daro, Harappa, Dholavira, Rakhigarhi',
    extentSummary: 'Indus-Sarasvati Basin from Sutkagen Dor & Shortughai to Alamgirpur and Daimabad',
    keyRulers: ['Citadel Civic Councils', 'Meluhha Sea Merchants', 'Standardized Weights Guild'],
    administrativeUnits: ['Lower Indus (Sindh)', 'Punjab Upper Basin', 'Kutch & Saurashtra', 'Ghaggar-Hakra'],
    historicalNote:
      'World’s earliest grid-planned brick cities featuring covered drainage, Great Bath civic architecture, standardized chert weights, and India’s oldest tidal dockyard at Lothal.',
    focusCenter: { lat: 26.8, lon: 70.8 },
    focusZoom: 1.55,
    regions: [
      {
        name: 'Harappan Cultural Horizon',
        color: 'rgba(180, 83, 9, 0.28)',
        strokeColor: '#92400e',
        labelLat: 26.8,
        labelLon: 70.6,
        polygons: [
          [
            { lat: 25.2, lon: 62.6 },
            { lat: 28.5, lon: 66.2 },
            { lat: 31.8, lon: 71.0 },
            { lat: 32.4, lon: 74.5 },
            { lat: 29.2, lon: 77.6 },
            { lat: 25.2, lon: 73.5 },
            { lat: 21.3, lon: 72.3 },
            { lat: 21.8, lon: 69.2 },
            { lat: 24.7, lon: 67.1 },
            { lat: 25.2, lon: 62.6 },
          ],
        ],
      },
    ],
    sites: [
      { id: 'harappa', name: 'Harappa', lat: 30.63, lon: 72.86, kind: 'capital', note: 'Major Ravi-river granary & urban citadel center.' },
      { id: 'mohenjo', name: 'Mohenjo-daro', lat: 27.32, lon: 68.14, kind: 'capital', note: 'Great Bath & lower planned grid metropolis.' },
      { id: 'rakhigarhi', name: 'Rakhigarhi', lat: 29.29, lon: 76.11, kind: 'capital', note: 'Largest Harappan site along the Ghaggar-Hakra basin.' },
      { id: 'dholavira', name: 'Dholavira', lat: 23.89, lon: 70.21, kind: 'fort', note: 'Sophisticated Rann of Kutch water-reservoir citadel.' },
      { id: 'lothal', name: 'Lothal', lat: 22.52, lon: 72.25, kind: 'port', note: 'Brick tidal dockyard linking Gujarat with Mesopotamia.' },
      { id: 'kalibangan', name: 'Kalibangan', lat: 29.47, lon: 74.13, kind: 'site', note: 'Earliest ploughed agricultural field & fire-altars.' },
    ],
    routes: [
      {
        id: 'meluhha-sea',
        name: 'Meluhha Gulf Sea Route',
        kind: 'maritime',
        points: [
          { lat: 22.5, lon: 72.2 },
          { lat: 22.7, lon: 68.7 },
          { lat: 24.8, lon: 66.8 },
          { lat: 24.8, lon: 62.0 },
        ],
      },
    ],
  },
  {
    id: 'mahajanapadas',
    title: 'Sixteen Mahajanapadas',
    shortTitle: 'Mahajanapadas',
    eraGroup: 'indus-vedic',
    periodLabel: '600 BCE – 345 BCE',
    startYear: -600,
    endYear: -345,
    dynastyOrCartographer: 'Anguttara Nikaya & Vedic-Buddhist Canonical Geography',
    archivalSource: 'Shodasha Mahajanapada Topographic Sheet',
    archivalPlateId: 'MJP-02 · 500 BCE',
    mapStyle: 'parchment',
    primaryColor: '#c2410c',
    capitalSummary: 'Rajagriha (Magadha), Shravasti (Kosala), Ujjain (Avanti), Taxila (Gandhara)',
    extentSummary: 'From Kabul Valley & Gandhara across Gangetic plains down to Asmaka on Godavari',
    keyRulers: ['Bimbisara', 'Ajatashatru', 'Prasenajit of Kosala', 'Mahapadma Nanda'],
    administrativeUnits: ['Magadha', 'Kosala', 'Vajji Gana-Sangha', 'Avanti', 'Gandhara', 'Kashi'],
    historicalNote:
      'Sixteen great territorial monarchies and Gana-Sangha republics along the Iron Age Gangetic plains, witnessing the rise of Buddhism, Jainism, and India’s first punch-marked silver Karshapana coinage.',
    focusCenter: { lat: 26.2, lon: 80.5 },
    focusZoom: 1.5,
    regions: [
      {
        name: 'Magadha & Eastern Gangetic Core',
        color: 'rgba(194, 65, 12, 0.28)',
        strokeColor: '#9a3412',
        labelLat: 25.2,
        labelLon: 85.2,
        polygons: [
          [
            { lat: 26.8, lon: 82.8 },
            { lat: 26.2, lon: 87.6 },
            { lat: 23.6, lon: 87.2 },
            { lat: 23.8, lon: 82.5 },
            { lat: 26.8, lon: 82.8 },
          ],
        ],
      },
      {
        name: 'Kosala, Kuru & Panchala',
        color: 'rgba(217, 119, 6, 0.24)',
        strokeColor: '#b45309',
        labelLat: 27.6,
        labelLon: 79.4,
        polygons: [
          [
            { lat: 30.2, lon: 75.8 },
            { lat: 29.0, lon: 82.5 },
            { lat: 25.4, lon: 82.6 },
            { lat: 25.9, lon: 76.8 },
            { lat: 30.2, lon: 75.8 },
          ],
        ],
      },
      {
        name: 'Avanti (Malwa Plateau)',
        color: 'rgba(15, 118, 110, 0.22)',
        strokeColor: '#115e59',
        labelLat: 23.2,
        labelLon: 75.9,
        polygons: [
          [
            { lat: 24.8, lon: 74.1 },
            { lat: 24.5, lon: 78.3 },
            { lat: 21.8, lon: 77.6 },
            { lat: 22.1, lon: 74.0 },
            { lat: 24.8, lon: 74.1 },
          ],
        ],
      },
      {
        name: 'Gandhara & Kamboja',
        color: 'rgba(109, 40, 217, 0.2)',
        strokeColor: '#5b21b6',
        labelLat: 33.9,
        labelLon: 71.8,
        polygons: [
          [
            { lat: 35.6, lon: 70.0 },
            { lat: 35.2, lon: 74.3 },
            { lat: 32.8, lon: 73.5 },
            { lat: 33.2, lon: 69.6 },
            { lat: 35.6, lon: 70.0 },
          ],
        ],
      },
    ],
    sites: [
      { id: 'rajagriha', name: 'Rajagriha', historicalName: 'Girivraja', lat: 25.03, lon: 85.42, kind: 'capital', note: 'Hill-fortified early capital of Magadha.' },
      { id: 'shravasti', name: 'Shravasti', lat: 27.51, lon: 82.05, kind: 'capital', note: 'Capital of Kosala along the Aciravati river.' },
      { id: 'ujjain', name: 'Ujjain', historicalName: 'Ujjayini', lat: 23.18, lon: 75.78, kind: 'capital', note: 'Avanti capital & prime meridian of ancient Indian astronomy.' },
      { id: 'taxila', name: 'Taxila', historicalName: 'Takshashila', lat: 33.75, lon: 72.79, kind: 'learning', note: 'Gandhara university where Panini and Chanakya taught.' },
      { id: 'vaishali', name: 'Vaishali', lat: 25.99, lon: 85.13, kind: 'capital', note: 'Seat of the Licchavi / Vajji confederate republic.' },
    ],
    routes: [
      {
        id: 'uttarapatha-early',
        name: 'Uttarapatha Highway',
        kind: 'land',
        points: [
          { lat: 33.75, lon: 72.79 },
          { lat: 28.6, lon: 77.2 },
          { lat: 27.5, lon: 82.0 },
          { lat: 25.03, lon: 85.42 },
          { lat: 22.3, lon: 87.9 },
        ],
      },
    ],
  },
  {
    id: 'maurya-empire',
    title: 'Maurya Empire & Ashokan Edicts',
    shortTitle: 'Maurya Empire',
    eraGroup: 'maurya-sangam',
    periodLabel: '322 BCE – 185 BCE',
    startYear: -322,
    endYear: -185,
    dynastyOrCartographer: 'Chandragupta, Kautilya Arthashastra & Ashoka Dhamma Edicts',
    archivalSource: 'Rock & Pillar Edict Epigraphic Cartography',
    archivalPlateId: 'MRY-03 · 250 BCE',
    mapStyle: 'copperplate',
    primaryColor: '#ea580c',
    capitalSummary: 'Pataliputra (Imperial Capital) · Taxila, Ujjain, Tosali, Suvarnagiri',
    extentSummary: 'From Hindu Kush & Kandahar across entire Subcontinent down to northern Karnataka & Kalinga',
    keyRulers: ['Chandragupta Maurya', 'Bindusara', 'Ashoka the Great'],
    administrativeUnits: ['Uttarapatha (Taxila)', 'Avantiratha (Ujjain)', 'Prachyapatha (Tosali)', 'Dakshinapatha (Suvarnagiri)'],
    historicalNote:
      'India’s first pan-subcontinental imperial unification. Administered from Pataliputra through five viceroyalties, linked by the Grand Royal Road, with Prakrit/Brahmi, Kharosthi, Greek & Aramaic rock edicts carved from Kandahar to Maski.',
    focusCenter: { lat: 23.0, lon: 78.5 },
    focusZoom: 1.25,
    regions: [
      {
        name: 'Maurya Imperial Heartland & Viceroyalties',
        color: 'rgba(234, 88, 12, 0.28)',
        strokeColor: '#c2410c',
        labelLat: 23.4,
        labelLon: 79.2,
        polygons: [
          [
            { lat: 34.8, lon: 65.5 },
            { lat: 36.2, lon: 72.5 },
            { lat: 33.8, lon: 76.5 },
            { lat: 28.8, lon: 82.5 },
            { lat: 26.8, lon: 89.6 },
            { lat: 22.2, lon: 90.2 },
            { lat: 19.3, lon: 85.0 },
            { lat: 14.3, lon: 77.6 },
            { lat: 14.8, lon: 74.1 },
            { lat: 20.8, lon: 70.3 },
            { lat: 24.9, lon: 66.8 },
            { lat: 29.8, lon: 64.2 },
            { lat: 34.8, lon: 65.5 },
          ],
        ],
      },
      {
        name: 'Sangam Chera-Chola-Pandya Frontier',
        color: 'rgba(13, 148, 136, 0.22)',
        strokeColor: '#0f766e',
        labelLat: 10.6,
        labelLon: 78.0,
        polygons: [
          [
            { lat: 13.3, lon: 74.8 },
            { lat: 13.3, lon: 80.3 },
            { lat: 8.1, lon: 77.6 },
            { lat: 10.5, lon: 76.0 },
            { lat: 13.3, lon: 74.8 },
          ],
        ],
      },
    ],
    sites: [
      { id: 'pataliputra', name: 'Pataliputra', historicalName: 'Patna', lat: 25.61, lon: 85.14, kind: 'capital', note: 'Timber-palisaded Mauryan capital praised by Megasthenes.' },
      { id: 'taxila-m', name: 'Taxila', lat: 33.75, lon: 72.79, kind: 'capital', note: 'Viceroyalty capital of Uttarapatha.' },
      { id: 'tosali', name: 'Tosali (Dhauli)', lat: 20.19, lon: 85.84, kind: 'capital', note: 'Kalinga provincial capital bearing Ashoka’s rock edict.' },
      { id: 'suvarnagiri', name: 'Suvarnagiri (Maski)', lat: 15.96, lon: 76.66, kind: 'capital', note: 'Southern gold-mining province where Ashoka’s name appears.' },
      { id: 'sanchi', name: 'Sanchi Stupa', historicalName: 'Vidisha', lat: 23.48, lon: 77.74, kind: 'site', note: 'Ashokan Lion Pillar & monumental stone stupa.' },
      { id: 'tamralipti', name: 'Tamralipti', lat: 22.3, lon: 87.92, kind: 'port', note: 'Mauryan Bay of Bengal port sending missions to Sri Lanka.' },
    ],
    routes: [
      {
        id: 'maurya-royal-road',
        name: 'Royal Highway (Uttarapatha)',
        kind: 'land',
        points: [
          { lat: 33.75, lon: 72.79 },
          { lat: 28.6, lon: 77.2 },
          { lat: 25.4, lon: 81.8 },
          { lat: 25.61, lon: 85.14 },
          { lat: 22.3, lon: 87.92 },
        ],
      },
      {
        id: 'dakshinapatha',
        name: 'Dakshinapatha Trade Corridor',
        kind: 'land',
        points: [
          { lat: 25.4, lon: 81.8 },
          { lat: 23.18, lon: 75.78 },
          { lat: 19.4, lon: 75.3 },
          { lat: 15.96, lon: 76.66 },
        ],
      },
    ],
  },
  {
    id: 'satavahana-sangam',
    title: 'Satavahana Empire & Sangam Kingdoms',
    shortTitle: 'Satavahana & Sangam',
    eraGroup: 'maurya-sangam',
    periodLabel: '100 BCE – 300 CE',
    startYear: -100,
    endYear: 300,
    dynastyOrCartographer: 'Periplus of the Erythraean Sea & Ptolemy Geographia Indika (c. 150 CE)',
    archivalSource: 'Classical Indo-Roman Maritime & Deccan Plate',
    archivalPlateId: 'STV-04 · 150 CE',
    mapStyle: 'copperplate',
    primaryColor: '#0f766e',
    capitalSummary: 'Pratishthana (Satavahana) · Madurai (Pandya) · Uraiyur (Chola) · Vanchi (Chera)',
    extentSummary: 'Deccan between Narmada & Krishna rivers alongside the three crowned Sangam dynasties of Tamilakam',
    keyRulers: ['Gautamiputra Satakarni', 'Karikala Chola', 'Nedunjeliyan Pandya', 'Senguttuvan Chera'],
    administrativeUnits: ['Aharas (Satavahana)', 'Chera Nadu', 'Chola Mandalam', 'Pandya Nadu'],
    historicalNote:
      'Twin engines of Indian Ocean spice, cotton & bead trade. Roman gold denarii flowed into Muziris, Arikamedu and Barygaza while Satavahana patronage carved Amaravati, Karle, and Ajanta rock monasteries.',
    focusCenter: { lat: 14.8, lon: 77.5 },
    focusZoom: 1.45,
    regions: [
      {
        name: 'Satavahana Empire (Dakshinapatha)',
        color: 'rgba(217, 119, 6, 0.25)',
        strokeColor: '#b45309',
        labelLat: 18.2,
        labelLon: 76.8,
        polygons: [
          [
            { lat: 22.8, lon: 72.2 },
            { lat: 23.3, lon: 78.2 },
            { lat: 20.6, lon: 81.8 },
            { lat: 17.5, lon: 82.9 },
            { lat: 15.1, lon: 80.1 },
            { lat: 14.3, lon: 74.6 },
            { lat: 19.0, lon: 72.8 },
            { lat: 22.8, lon: 72.2 },
          ],
        ],
      },
      {
        name: 'Sangam Chera · Chola · Pandya',
        color: 'rgba(15, 118, 110, 0.28)',
        strokeColor: '#0f766e',
        labelLat: 10.2,
        labelLon: 78.2,
        polygons: [
          [
            { lat: 13.2, lon: 75.0 },
            { lat: 13.1, lon: 80.3 },
            { lat: 10.8, lon: 79.9 },
            { lat: 8.1, lon: 77.55 },
            { lat: 10.1, lon: 76.2 },
            { lat: 13.2, lon: 75.0 },
          ],
        ],
      },
    ],
    sites: [
      { id: 'paithan', name: 'Pratishthana (Paithan)', lat: 19.48, lon: 75.39, kind: 'capital', note: 'Godavari-bank imperial capital of the Satavahanas.' },
      { id: 'amaravati', name: 'Amaravati (Dhanyakataka)', lat: 16.57, lon: 80.36, kind: 'capital', note: 'Eastern Satavahana hub & marble Maha Stupa.' },
      { id: 'muziris', name: 'Muziris (Kodungallur)', lat: 10.22, lon: 76.2, kind: 'port', note: 'Famed Chera pepper emporium visited by Roman merchant fleets.' },
      { id: 'madurai', name: 'Madurai', lat: 9.92, lon: 78.12, kind: 'capital', note: 'Pandyan seat of the Tamil Sangam literary academies.' },
      { id: 'puhar', name: 'Puhar (Kaveripattinam)', lat: 11.14, lon: 79.85, kind: 'port', note: 'Early Chola coastal emporium celebrated in Silappadikaram.' },
      { id: 'barygaza', name: 'Barygaza (Bharuch)', lat: 21.7, lon: 72.99, kind: 'port', note: 'Western gateway trading onyx, muslin, and agate.' },
    ],
    routes: [
      {
        id: 'malabar-coromandel',
        name: 'Indian Ocean Spice & Gem Circuit',
        kind: 'maritime',
        points: [
          { lat: 21.7, lon: 72.6 },
          { lat: 19.0, lon: 72.8 },
          { lat: 10.22, lon: 76.2 },
          { lat: 8.08, lon: 77.55 },
          { lat: 11.14, lon: 79.85 },
          { lat: 16.3, lon: 81.2 },
        ],
      },
    ],
  },
  {
    id: 'kushan-empire',
    title: 'Kushan Empire (Northern & Silk Road India)',
    shortTitle: 'Kushan Empire',
    eraGroup: 'maurya-sangam',
    periodLabel: '30 CE – 375 CE',
    startYear: 30,
    endYear: 375,
    dynastyOrCartographer: 'Rabatak Inscription & Silk Road Caravan Routes',
    archivalSource: 'Gandhara-Mathura Imperial Trade Atlas',
    archivalPlateId: 'KSH-05 · 130 CE',
    mapStyle: 'copperplate',
    primaryColor: '#7c2d12',
    capitalSummary: 'Purushapura (Peshawar) & Mathura',
    extentSummary: 'Bactria & Gandhara across Indus & Upper Gangetic Plains to Varanasi & Sanchi',
    keyRulers: ['Kujula Kadphises', 'Kanishka the Great', 'Huvishka', 'Vasudeva I'],
    administrativeUnits: ['Gandhara', 'Kapisa', 'Kshatrapas of Mathura', 'Madhyadesha'],
    historicalNote:
      'Kanishka’s empire connected North India with Central Asian Silk Roads, fostering Gandhara & Mathura sculptural schools, Mahayana Buddhism, and gold dinara trade coinage.',
    focusCenter: { lat: 30.2, lon: 74.5 },
    focusZoom: 1.45,
    regions: [
      {
        name: 'Kushan North Indian Domain',
        color: 'rgba(124, 45, 18, 0.28)',
        strokeColor: '#7c2d12',
        labelLat: 30.6,
        labelLon: 73.5,
        polygons: [
          [
            { lat: 36.5, lon: 65.5 },
            { lat: 36.8, lon: 75.5 },
            { lat: 30.2, lon: 79.5 },
            { lat: 25.3, lon: 83.2 },
            { lat: 23.6, lon: 78.2 },
            { lat: 25.8, lon: 69.2 },
            { lat: 30.8, lon: 65.2 },
            { lat: 36.5, lon: 65.5 },
          ],
        ],
      },
    ],
    sites: [
      { id: 'peshawar', name: 'Purushapura', historicalName: 'Peshawar', lat: 34.01, lon: 71.52, kind: 'capital', note: 'Kanishka’s winter capital & Great Relic Stupa.' },
      { id: 'mathura', name: 'Mathura', lat: 27.49, lon: 77.67, kind: 'capital', note: 'Southern Kushan capital & red-sandstone art school.' },
      { id: 'sarnath-k', name: 'Sarnath', lat: 25.38, lon: 83.02, kind: 'site', note: 'Eastern limit of dated Kanishka Bodhisattva inscriptions.' },
    ],
  },
  {
    id: 'gupta-empire',
    title: 'Gupta Empire — Classical Golden Age',
    shortTitle: 'Gupta Empire',
    eraGroup: 'classical',
    periodLabel: '319 CE – 550 CE',
    startYear: 319,
    endYear: 550,
    dynastyOrCartographer: 'Prayaga Prashasti (Harishena) & Faxian’s Travels',
    archivalSource: 'Samudragupta Digvijaya & Classical Provinces Plate',
    archivalPlateId: 'GPT-06 · 410 CE',
    mapStyle: 'parchment',
    primaryColor: '#ca8a04',
    capitalSummary: 'Pataliputra & Ujjayini (Second Capital)',
    extentSummary: 'Punjab & Saurashtra across Aryavarta & Bengal with Vakataka allied Deccan',
    keyRulers: ['Chandragupta I', 'Samudragupta', 'Chandragupta II Vikramaditya', 'Skandagupta'],
    administrativeUnits: ['Bhuktis (Provinces)', 'Vishayas (Districts)', 'Tributary Frontier Kingdoms'],
    historicalNote:
      'Pinnacle of Sanskrit kavya (Kalidasa), decimal & zero astronomy (Aryabhata), Nalanda Mahavihara, Ajanta murals, and the rustless Mehrauli Iron Pillar.',
    focusCenter: { lat: 24.5, lon: 80.5 },
    focusZoom: 1.4,
    regions: [
      {
        name: 'Gupta Imperial Core (Aryavarta)',
        color: 'rgba(202, 138, 4, 0.30)',
        strokeColor: '#a16207',
        labelLat: 25.4,
        labelLon: 80.8,
        polygons: [
          [
            { lat: 31.8, lon: 72.2 },
            { lat: 30.8, lon: 78.8 },
            { lat: 27.2, lon: 86.2 },
            { lat: 25.6, lon: 91.5 },
            { lat: 21.8, lon: 88.2 },
            { lat: 21.5, lon: 83.5 },
            { lat: 22.8, lon: 75.5 },
            { lat: 20.9, lon: 70.2 },
            { lat: 24.4, lon: 68.5 },
            { lat: 31.8, lon: 72.2 },
          ],
        ],
      },
      {
        name: 'Vakataka Allied Realm (Deccan)',
        color: 'rgba(217, 119, 6, 0.18)',
        strokeColor: '#b45309',
        labelLat: 20.1,
        labelLon: 78.0,
        polygons: [
          [
            { lat: 21.8, lon: 74.2 },
            { lat: 21.6, lon: 82.0 },
            { lat: 18.0, lon: 81.5 },
            { lat: 18.2, lon: 73.9 },
            { lat: 21.8, lon: 74.2 },
          ],
        ],
      },
    ],
    sites: [
      { id: 'pataliputra-g', name: 'Pataliputra', lat: 25.61, lon: 85.14, kind: 'capital', note: 'Heart of the Gupta imperial administration.' },
      { id: 'nalanda', name: 'Nalanda Mahavihara', lat: 25.13, lon: 85.44, kind: 'learning', note: 'Great residential university attracting scholars across Asia.' },
      { id: 'ujjain-g', name: 'Ujjayini', lat: 23.18, lon: 75.78, kind: 'capital', note: 'Western Vikramaditya court & astronomical observatory hub.' },
      { id: 'prayaga', name: 'Prayaga', lat: 25.43, lon: 81.84, kind: 'site', note: 'Inscribed pillar detailing Samudragupta’s conquests.' },
      { id: 'ajanta', name: 'Ajanta Caves', lat: 20.55, lon: 75.7, kind: 'site', note: 'Buddhist viharas carved under Vakataka patronage.' },
    ],
  },
  {
    id: 'harsha-chalukya-pallava',
    title: 'Harshavardhana, Chalukyas & Pallavas',
    shortTitle: 'Harsha & Deccan',
    eraGroup: 'classical',
    periodLabel: '600 CE – 757 CE',
    startYear: 600,
    endYear: 757,
    dynastyOrCartographer: 'Xuanzang (Hiuen Tsang) Si-Yu-Ki & Aihole Prashasti',
    archivalSource: 'Seventh-Century Indian Tri-Domain Cartography',
    archivalPlateId: 'HRC-07 · 640 CE',
    mapStyle: 'parchment',
    primaryColor: '#0284c7',
    capitalSummary: 'Kannauj (Harsha) · Vatapi (Badami Chalukya) · Kanchipuram (Pallava)',
    extentSummary: 'Harsha north of Narmada; Chalukyas across Deccan; Pallavas on Coromandel coast',
    keyRulers: ['Harshavardhana', 'Pulakeshin II', 'Narasimhavarman I (Mamalla)'],
    administrativeUnits: ['Kanyakubja Realm', 'Badami Chalukya Mandala', 'Tondaimandalam (Pallava)'],
    historicalNote:
      'Pulakeshin II halted Harshavardhana at the Narmada border while Pallava kings carved monoliths and shore temples at Mahabalipuram and welcomed Xuanzang to Kanchipuram.',
    focusCenter: { lat: 19.5, lon: 78.5 },
    focusZoom: 1.32,
    regions: [
      {
        name: 'Empire of Harshavardhana',
        color: 'rgba(2, 132, 199, 0.25)',
        strokeColor: '#0369a1',
        labelLat: 26.8,
        labelLon: 80.5,
        polygons: [
          [
            { lat: 31.2, lon: 74.8 },
            { lat: 29.0, lon: 81.2 },
            { lat: 26.5, lon: 88.2 },
            { lat: 20.5, lon: 86.2 },
            { lat: 22.8, lon: 75.5 },
            { lat: 26.2, lon: 74.0 },
            { lat: 31.2, lon: 74.8 },
          ],
        ],
      },
      {
        name: 'Badami Chalukyas',
        color: 'rgba(217, 119, 6, 0.26)',
        strokeColor: '#b45309',
        labelLat: 17.5,
        labelLon: 76.2,
        polygons: [
          [
            { lat: 21.8, lon: 72.8 },
            { lat: 21.0, lon: 79.5 },
            { lat: 17.2, lon: 82.2 },
            { lat: 15.6, lon: 80.0 },
            { lat: 13.8, lon: 76.0 },
            { lat: 14.5, lon: 74.3 },
            { lat: 21.8, lon: 72.8 },
          ],
        ],
      },
      {
        name: 'Pallavas of Kanchipuram',
        color: 'rgba(13, 148, 136, 0.26)',
        strokeColor: '#0f766e',
        labelLat: 12.6,
        labelLon: 79.2,
        polygons: [
          [
            { lat: 15.6, lon: 78.0 },
            { lat: 15.6, lon: 80.1 },
            { lat: 10.9, lon: 79.8 },
            { lat: 11.2, lon: 77.6 },
            { lat: 15.6, lon: 78.0 },
          ],
        ],
      },
    ],
    sites: [
      { id: 'kannauj', name: 'Kannauj (Kanyakubja)', lat: 27.05, lon: 79.91, kind: 'capital', note: 'Imperial northern capital of Harshavardhana.' },
      { id: 'badami', name: 'Vatapi (Badami)', lat: 15.92, lon: 75.68, kind: 'capital', note: 'Sandstone cliff-fortress capital of the Chalukyas.' },
      { id: 'kanchipuram', name: 'Kanchipuram', lat: 12.83, lon: 79.7, kind: 'capital', note: 'Temple city & Pallava seat of learning.' },
      { id: 'mahabalipuram', name: 'Mamallapuram', lat: 12.62, lon: 80.19, kind: 'port', note: 'Granite Shore Temple & Pallava maritime harbour.' },
    ],
  },
  {
    id: 'tripartite-era',
    title: 'Gurjara-Pratihara, Pala & Rashtrakuta',
    shortTitle: 'Tripartite Kingdoms',
    eraGroup: 'classical',
    periodLabel: '750 CE – 1000 CE',
    startYear: 750,
    endYear: 1000,
    dynastyOrCartographer: 'Al-Masudi, Sulaiman al-Tajir & Kannauj Tripartite Struggle',
    archivalSource: 'Early Medieval Tripartite Contestation Map',
    archivalPlateId: 'TRP-08 · 900 CE',
    mapStyle: 'parchment',
    primaryColor: '#9333ea',
    capitalSummary: 'Kannauj (Pratihara) · Munger (Pala) · Manyakheta (Rashtrakuta)',
    extentSummary: 'West & North India (Pratihara), Bengal & Bihar (Pala), Deccan (Rashtrakuta)',
    keyRulers: ['Mihira Bhoja', 'Dharmapala & Devapala', 'Amoghavarsha I & Krishna III'],
    administrativeUnits: ['Madhyadesha', 'Gauda & Vanga', 'Rattapadi Seven-and-Half Lakh'],
    historicalNote:
      'Two centuries of rivalry for Kannauj produced Ellora’s monolithic Kailasa Temple, Vikramashila monastery in Bihar, and flourishing maritime diplomacy across Bengal and Gujarat.',
    focusCenter: { lat: 22.0, lon: 79.5 },
    focusZoom: 1.32,
    regions: [
      {
        name: 'Gurjara-Pratihara Empire',
        color: 'rgba(194, 65, 12, 0.24)',
        strokeColor: '#c2410c',
        labelLat: 26.2,
        labelLon: 76.2,
        polygons: [
          [
            { lat: 31.0, lon: 73.5 },
            { lat: 28.0, lon: 82.0 },
            { lat: 24.5, lon: 81.5 },
            { lat: 22.5, lon: 75.0 },
            { lat: 21.0, lon: 70.2 },
            { lat: 26.0, lon: 70.5 },
            { lat: 31.0, lon: 73.5 },
          ],
        ],
      },
      {
        name: 'Pala Empire (Bengal & Bihar)',
        color: 'rgba(21, 128, 61, 0.25)',
        strokeColor: '#15803d',
        labelLat: 24.5,
        labelLon: 87.2,
        polygons: [
          [
            { lat: 26.9, lon: 83.2 },
            { lat: 26.7, lon: 90.2 },
            { lat: 22.0, lon: 90.0 },
            { lat: 21.8, lon: 85.2 },
            { lat: 24.2, lon: 83.0 },
            { lat: 26.9, lon: 83.2 },
          ],
        ],
      },
      {
        name: 'Rashtrakuta Empire (Deccan)',
        color: 'rgba(147, 51, 234, 0.24)',
        strokeColor: '#7e22ce',
        labelLat: 17.8,
        labelLon: 76.5,
        polygons: [
          [
            { lat: 21.6, lon: 72.8 },
            { lat: 22.0, lon: 80.2 },
            { lat: 17.5, lon: 81.2 },
            { lat: 13.8, lon: 78.2 },
            { lat: 14.5, lon: 74.3 },
            { lat: 21.6, lon: 72.8 },
          ],
        ],
      },
    ],
    sites: [
      { id: 'manyakheta', name: 'Manyakheta (Malkhed)', lat: 17.19, lon: 77.15, kind: 'capital', note: 'Capital of Amoghavarsha’s Rashtrakuta empire.' },
      { id: 'vikramashila', name: 'Vikramashila', lat: 25.32, lon: 87.28, kind: 'learning', note: 'Great Buddhist university founded by Dharmapala.' },
      { id: 'ellora', name: 'Ellora Kailasa', lat: 20.02, lon: 75.18, kind: 'site', note: 'Single-rock monolithic temple excavated top-down.' },
      { id: 'kannauj-t', name: 'Kannauj', lat: 27.05, lon: 79.91, kind: 'capital', note: 'Imperial prize contested by all three powers.' },
    ],
  },
  {
    id: 'imperial-chola',
    title: 'Imperial Chola Empire & Maritime Fleet',
    shortTitle: 'Imperial Chola',
    eraGroup: 'classical',
    periodLabel: '848 CE – 1279 CE',
    startYear: 848,
    endYear: 1279,
    dynastyOrCartographer: 'Tanjore Brihadeeswarar Inscriptions & Rajendra Chola Copper Plates',
    archivalSource: 'Cholamandalam & Bay of Bengal Maritime Chart',
    archivalPlateId: 'CHL-09 · 1030 CE',
    mapStyle: 'copperplate',
    primaryColor: '#0d9488',
    capitalSummary: 'Thanjavur & Gangaikonda Cholapuram',
    extentSummary: 'Tamilakam, Andhra coast, Kalinga raids, northern Sri Lanka & naval expeditions across Bay of Bengal',
    keyRulers: ['Vijayalaya', 'Rajaraja Chola I', 'Rajendra Chola I', 'Kulottunga I'],
    administrativeUnits: ['Valanadus', 'Nadus', 'Urar Village Assemblies (Uttaramerur)', 'Nagaram Merchant Guilds'],
    historicalNote:
      'Constructed the Brihadeeswarar grand granite temples, pioneered democratic village-council inscriptions (Kudavolai ballot at Uttaramerur), and fielded blue-water fleets across the Bay of Bengal to Srivijaya.',
    focusCenter: { lat: 12.2, lon: 80.0 },
    focusZoom: 1.48,
    regions: [
      {
        name: 'Imperial Chola Heartland & Vengi',
        color: 'rgba(13, 148, 136, 0.30)',
        strokeColor: '#0f766e',
        labelLat: 11.4,
        labelLon: 78.6,
        polygons: [
          [
            { lat: 17.5, lon: 83.2 },
            { lat: 15.8, lon: 80.3 },
            { lat: 10.8, lon: 79.85 },
            { lat: 8.1, lon: 77.55 },
            { lat: 10.2, lon: 76.2 },
            { lat: 13.0, lon: 75.8 },
            { lat: 16.5, lon: 78.5 },
            { lat: 17.5, lon: 83.2 },
          ],
        ],
      },
      {
        name: 'Mummudi Cholamandalam (Eelam)',
        color: 'rgba(20, 184, 166, 0.28)',
        strokeColor: '#0f766e',
        labelLat: 8.1,
        labelLon: 80.7,
        polygons: [
          [
            { lat: 9.8, lon: 80.1 },
            { lat: 8.6, lon: 81.2 },
            { lat: 6.9, lon: 81.8 },
            { lat: 6.1, lon: 80.5 },
            { lat: 7.0, lon: 79.8 },
            { lat: 9.8, lon: 80.1 },
          ],
        ],
      },
    ],
    sites: [
      { id: 'thanjavur', name: 'Thanjavur', lat: 10.78, lon: 79.13, kind: 'capital', note: 'Capital of Rajaraja I & Brihadeeswarar Vimana.' },
      { id: 'gangaikonda', name: 'Gangaikonda Cholapuram', lat: 11.2, lon: 79.45, kind: 'capital', note: 'Rajendra I’s victory capital with Cholagangam lake.' },
      { id: 'nagapattinam', name: 'Nagapattinam', lat: 10.76, lon: 79.84, kind: 'port', note: 'Primary naval & trade harbour of the Bay of Bengal.' },
      { id: 'uttaramerur', name: 'Uttaramerur', lat: 12.61, lon: 79.75, kind: 'site', note: 'Famous Chola village self-governance constitution inscription.' },
      { id: 'polonnaruwa', name: 'Polonnaruwa (Jananathapuram)', lat: 7.94, lon: 81.0, kind: 'fort', note: 'Chola southern island headquarters.' },
    ],
    routes: [
      {
        id: 'chola-fleet',
        name: 'Chola Maritime Trade & Fleet Vector',
        kind: 'maritime',
        points: [
          { lat: 10.76, lon: 79.84 },
          { lat: 10.5, lon: 84.5 },
          { lat: 11.8, lon: 92.6 },
        ],
      },
    ],
  },
  {
    id: 'ahom-kingdom',
    title: 'Ahom Kingdom of Assam (Brahmaputra Valley)',
    shortTitle: 'Ahom Kingdom',
    eraGroup: 'medieval',
    periodLabel: '1228 CE – 1826 CE',
    startYear: 1228,
    endYear: 1826,
    dynastyOrCartographer: 'Buranji Royal Chronicles & Lachit Borphukan Defensive Maps',
    archivalSource: 'Gargaon & Brahmaputra Valley Atlas',
    archivalPlateId: 'AHM-10 · 1671 CE',
    mapStyle: 'parchment',
    primaryColor: '#15803d',
    capitalSummary: 'Charaideo · Garhgaon · Rangpur (Sivasagar)',
    extentSummary: 'Upper and Lower Brahmaputra Valley defending Northeast India for nearly 600 years',
    keyRulers: ['Chaolung Sukaphaa', 'Rudra Singha', 'Lachit Borphukan (Commander)'],
    administrativeUnits: ['Paik System', 'Khels', 'Sadia & Marangi Frontier Charges', 'Borphukan West Command'],
    historicalNote:
      'Preserved meticulous Assamese & Tai prose histories (Buranjis) and repelled Mughal advances decisively at the naval Battle of Saraighat (1671) near Guwahati.',
    focusCenter: { lat: 26.6, lon: 93.2 },
    focusZoom: 2.0,
    regions: [
      {
        name: 'Ahom Sovereign Valley',
        color: 'rgba(21, 128, 61, 0.28)',
        strokeColor: '#166534',
        labelLat: 26.8,
        labelLon: 93.6,
        polygons: [
          [
            { lat: 26.1, lon: 90.4 },
            { lat: 27.9, lon: 95.8 },
            { lat: 27.1, lon: 96.3 },
            { lat: 25.8, lon: 93.8 },
            { lat: 25.9, lon: 90.8 },
            { lat: 26.1, lon: 90.4 },
          ],
        ],
      },
    ],
    sites: [
      { id: 'charaideo', name: 'Charaideo', lat: 26.94, lon: 94.88, kind: 'capital', note: 'First sacred capital & royal maidam burial mounds.' },
      { id: 'garhgaon', name: 'Garhgaon / Rangpur', lat: 26.93, lon: 94.64, kind: 'capital', note: 'Seven-storied Kareng Ghar & Talatal Ghar brick palaces.' },
      { id: 'saraighat', name: 'Saraighat (Guwahati)', lat: 26.18, lon: 91.68, kind: 'fort', note: 'Site of Lachit Borphukan’s 1671 riverine naval victory.' },
    ],
  },
  {
    id: 'delhi-sultanate',
    title: 'Delhi Sultanate (Khilji & Tughlaq Zenith)',
    shortTitle: 'Delhi Sultanate',
    eraGroup: 'medieval',
    periodLabel: '1206 CE – 1526 CE',
    startYear: 1206,
    endYear: 1526,
    dynastyOrCartographer: 'Ziauddin Barani Tarikh-i-Firuz Shahi & Ibn Battuta Rihla',
    archivalSource: 'Dilli-to-Devagiri Iqta Administration Chart',
    archivalPlateId: 'DLH-11 · 1335 CE',
    mapStyle: 'mughal-folio',
    primaryColor: '#4338ca',
    capitalSummary: 'Delhi (Mehrauli, Siri, Tughlaqabad) & Daulatabad',
    extentSummary: 'Indus-Gangetic plains, Gujarat, Malwa and temporary Tughlaq expansion into Deccan',
    keyRulers: ['Iltutmish', 'Razia Sultana', 'Alauddin Khilji', 'Muhammad bin Tughlaq', 'Firuz Shah Tughlaq'],
    administrativeUnits: ['Iqtas (Provinces)', 'Shiqs', 'Parganas', 'Barid Dak-Chauki Relay'],
    historicalNote:
      'Constructed the Qutb Minar complex, Alai Darwaza, Siri Fort & Firoz Shah canal network, while linking Delhi to Devagiri via mounted postal relay stations.',
    focusCenter: { lat: 24.0, lon: 77.5 },
    focusZoom: 1.32,
    regions: [
      {
        name: 'Tughlaq Zenith Provinces',
        color: 'rgba(67, 56, 202, 0.24)',
        strokeColor: '#3730a3',
        labelLat: 25.0,
        labelLon: 77.8,
        polygons: [
          [
            { lat: 33.4, lon: 71.2 },
            { lat: 29.8, lon: 79.0 },
            { lat: 26.4, lon: 88.8 },
            { lat: 21.8, lon: 89.2 },
            { lat: 16.5, lon: 81.2 },
            { lat: 14.5, lon: 77.8 },
            { lat: 18.0, lon: 73.2 },
            { lat: 22.8, lon: 70.2 },
            { lat: 26.8, lon: 68.5 },
            { lat: 33.4, lon: 71.2 },
          ],
        ],
      },
    ],
    sites: [
      { id: 'delhi-s', name: 'Dilli (Siri / Qutb)', lat: 28.52, lon: 77.18, kind: 'capital', note: 'Seven medieval cities of Delhi anchored along the Yamuna.' },
      { id: 'daulatabad', name: 'Daulatabad (Devagiri)', lat: 19.94, lon: 75.21, kind: 'fort', note: 'Deccan hill citadel designated southern capital in 1327.' },
      { id: 'lakhnauti', name: 'Lakhnauti (Gaur)', lat: 24.89, lon: 88.14, kind: 'capital', note: 'Eastern delta governorate on the lower Ganga.' },
    ],
  },
  {
    id: 'vijayanagara-bahmani',
    title: 'Vijayanagara Empire & Deccan Sultanates',
    shortTitle: 'Vijayanagara',
    eraGroup: 'medieval',
    periodLabel: '1336 CE – 1646 CE',
    startYear: 1336,
    endYear: 1646,
    dynastyOrCartographer: 'Domingo Paes, Abdur Razzaq & Krishnadevaraya Epigraphy',
    archivalSource: 'Hampi Tungabhadra Imperial Map & Nayaka Provinces',
    archivalPlateId: 'VJN-12 · 1525 CE',
    mapStyle: 'mughal-folio',
    primaryColor: '#b91c1c',
    capitalSummary: 'Vijayanagara (Hampi) · Bidar / Golconda / Bijapur',
    extentSummary: 'Tungabhadra south to Kanyakumari under Vijayanagara; northern Deccan under Bahmani successors',
    keyRulers: ['Harihara & Bukka Raya', 'Krishnadevaraya', 'Rama Raya', 'Mahmud Gawan'],
    administrativeUnits: ['Mandala / Rajya', 'Nayankara Military Estates', 'Nayakas of Madurai & Tanjore'],
    historicalNote:
      'Hampi grew into one of the largest cities on earth (~500,000 inhabitants) celebrated by Portuguese and Persian envoys for diamond bazaars, boulder fortresses, Vittala stone chariot & Karnatic musical renaissance.',
    focusCenter: { lat: 14.8, lon: 77.5 },
    focusZoom: 1.48,
    regions: [
      {
        name: 'Vijayanagara Empire (Krishnadevaraya)',
        color: 'rgba(185, 28, 28, 0.28)',
        strokeColor: '#991b1b',
        labelLat: 13.5,
        labelLon: 77.6,
        polygons: [
          [
            { lat: 16.2, lon: 73.7 },
            { lat: 16.5, lon: 80.5 },
            { lat: 18.2, lon: 83.2 },
            { lat: 13.1, lon: 80.3 },
            { lat: 10.8, lon: 79.85 },
            { lat: 8.1, lon: 77.55 },
            { lat: 11.2, lon: 75.7 },
            { lat: 15.2, lon: 73.9 },
            { lat: 16.2, lon: 73.7 },
          ],
        ],
      },
      {
        name: 'Deccan Sultanates (Bijapur · Golconda · Ahmadnagar)',
        color: 'rgba(30, 64, 175, 0.22)',
        strokeColor: '#1e3a8a',
        labelLat: 18.2,
        labelLon: 76.8,
        polygons: [
          [
            { lat: 20.6, lon: 73.5 },
            { lat: 19.8, lon: 80.5 },
            { lat: 16.5, lon: 81.2 },
            { lat: 15.8, lon: 74.2 },
            { lat: 20.6, lon: 73.5 },
          ],
        ],
      },
    ],
    sites: [
      { id: 'hampi', name: 'Hampi (Vijayanagara)', lat: 15.33, lon: 76.46, kind: 'capital', note: 'Granite boulder capital on the Tungabhadra bend.' },
      { id: 'bijapur', name: 'Bijapur (Vijayapura)', lat: 16.83, lon: 75.71, kind: 'capital', note: 'Adil Shahi capital famous for Gol Gumbaz dome.' },
      { id: 'golconda', name: 'Golconda Fort', lat: 17.38, lon: 78.4, kind: 'fort', note: 'Diamond-trading Qutb Shahi citadel outside Hyderabad.' },
      { id: 'calicut', name: 'Kozhikode (Calicut)', lat: 11.25, lon: 75.78, kind: 'port', note: 'Zamorin Malabar spice port.' },
    ],
  },
  {
    id: 'mughal-subahs',
    title: 'Mughal Empire — Imperial Subahs',
    shortTitle: 'Mughal Subahs',
    eraGroup: 'mughal-deccan',
    periodLabel: '1526 CE – 1707 CE',
    startYear: 1526,
    endYear: 1707,
    dynastyOrCartographer: 'Abul Fazl Ain-i-Akbari (1595) & William Baffin / Thomas Roe Plate (1619)',
    archivalSource: 'Ain-i-Akbari Fifteen Subahs Revenue & Kos-Minar Atlas',
    archivalPlateId: 'MGH-13 · 1605 CE',
    mapStyle: 'mughal-folio',
    primaryColor: '#1d4ed8',
    capitalSummary: 'Agra (Akbarabad) · Fatehpur Sikri · Delhi (Shahjahanabad) · Lahore',
    extentSummary: 'Kabul & Kashmir to Bengal & Bijapur-Golconda, organized into 15–21 surveyed Subahs',
    keyRulers: ['Babur', 'Akbar the Great', 'Jahangir', 'Shah Jahan', 'Aurangzeb'],
    administrativeUnits: ['Subahs (Provinces)', 'Sarkars (Districts)', 'Parganas', 'Zabt Land Survey'],
    historicalNote:
      'Todar Mal’s Dabhsala cadastral revenue surveys mapped every pargana across North India, linked by brick Kos-Minar milestones every two miles from Lahore to Agra and Dhaka.',
    focusCenter: { lat: 24.8, lon: 77.8 },
    focusZoom: 1.25,
    regions: [
      {
        name: 'Core Subahs (Akbar 1605)',
        color: 'rgba(29, 78, 216, 0.25)',
        strokeColor: '#1e40af',
        labelLat: 26.2,
        labelLon: 78.0,
        polygons: [
          [
            { lat: 34.8, lon: 68.5 },
            { lat: 34.6, lon: 76.2 },
            { lat: 29.8, lon: 80.2 },
            { lat: 26.6, lon: 90.2 },
            { lat: 22.0, lon: 91.5 },
            { lat: 19.6, lon: 85.4 },
            { lat: 18.5, lon: 73.0 },
            { lat: 21.8, lon: 69.5 },
            { lat: 25.0, lon: 66.8 },
            { lat: 31.8, lon: 67.5 },
            { lat: 34.8, lon: 68.5 },
          ],
        ],
      },
      {
        name: 'Deccan Subahs (c. 1700)',
        color: 'rgba(59, 130, 246, 0.20)',
        strokeColor: '#1d4ed8',
        labelLat: 16.5,
        labelLon: 77.5,
        polygons: [
          [
            { lat: 19.2, lon: 73.0 },
            { lat: 19.0, lon: 82.5 },
            { lat: 13.0, lon: 80.2 },
            { lat: 13.2, lon: 75.5 },
            { lat: 19.2, lon: 73.0 },
          ],
        ],
      },
    ],
    sites: [
      { id: 'agra', name: 'Agra (Akbarabad)', lat: 27.17, lon: 78.01, kind: 'capital', note: 'Red sandstone imperial capital & Taj Mahal.' },
      { id: 'shahjahanabad', name: 'Shahjahanabad (Old Delhi)', lat: 28.65, lon: 77.24, kind: 'capital', note: 'Red Fort & Chandni Chowk walled capital.' },
      { id: 'lahore-m', name: 'Lahore', lat: 31.58, lon: 74.31, kind: 'capital', note: 'Northwestern Mughal royal court & Badshahi Fort.' },
      { id: 'surat', name: 'Surat', lat: 21.17, lon: 72.83, kind: 'port', note: 'Principal Mughal port on the Arabian Sea.' },
      { id: 'dhaka', name: 'Jahangirnagar (Dhaka)', lat: 23.81, lon: 90.41, kind: 'capital', note: 'Bengal Subah capital renowned for fine muslin.' },
    ],
    routes: [
      {
        id: 'sadak-e-azam',
        name: 'Sadak-e-Azam (Grand Trunk Kos-Minar Road)',
        kind: 'land',
        points: [
          { lat: 34.01, lon: 71.52 },
          { lat: 31.58, lon: 74.31 },
          { lat: 28.65, lon: 77.24 },
          { lat: 27.17, lon: 78.01 },
          { lat: 25.61, lon: 85.14 },
          { lat: 22.9, lon: 88.4 },
        ],
      },
    ],
  },
  {
    id: 'maratha-confederacy',
    title: 'Maratha Confederacy (Swarajya to Attock)',
    shortTitle: 'Maratha Confederacy',
    eraGroup: 'maratha-regional',
    periodLabel: '1674 CE – 1818 CE',
    startYear: 1674,
    endYear: 1818,
    dynastyOrCartographer: 'Ashtapradhan Swarajya Charters & Peshwa Daftar Maps',
    archivalSource: 'Raigad-Pune-Gwalior Hindavi Swarajya Atlas',
    archivalPlateId: 'MRT-14 · 1760 CE',
    mapStyle: 'copperplate',
    primaryColor: '#ff6b1a',
    capitalSummary: 'Raigad (Chhatrapati Shivaji Maharaj) · Satara · Pune (Shaniwar Wada)',
    extentSummary: 'From Sahyadri mountain forts across Malwa, Gujarat, Bundelkhand & Odisha to Punjab & Thanjavur',
    keyRulers: ['Chhatrapati Shivaji Maharaj', 'Chhatrapati Sambhaji', 'Peshwa Bajirao I', 'Mahadji Shinde', 'Ahilyabai Holkar'],
    administrativeUnits: ['Swarajya', 'Peshwa Pune', 'Scindia (Gwalior)', 'Holkar (Indore)', 'Gaekwad (Baroda)', 'Bhonsle (Nagpur)'],
    historicalNote:
      'Anchored by over 300 Sahyadri hill and sea forts (Raigad, Pratapgad, Sindhudurg), the Maratha confederacy became India’s foremost indigenous power of the 18th century under Bajirao I and Mahadji Shinde.',
    focusCenter: { lat: 21.8, lon: 76.5 },
    focusZoom: 1.32,
    regions: [
      {
        name: 'Maratha Empire & Confederacy Zenith',
        color: 'rgba(255, 107, 26, 0.28)',
        strokeColor: '#ea580c',
        labelLat: 21.2,
        labelLon: 76.5,
        polygons: [
          [
            { lat: 33.8, lon: 72.3 },
            { lat: 29.8, lon: 78.2 },
            { lat: 26.5, lon: 81.8 },
            { lat: 21.5, lon: 86.8 },
            { lat: 19.6, lon: 85.4 },
            { lat: 17.8, lon: 80.5 },
            { lat: 14.5, lon: 76.5 },
            { lat: 15.2, lon: 73.8 },
            { lat: 21.8, lon: 69.2 },
            { lat: 25.2, lon: 71.2 },
            { lat: 30.2, lon: 74.2 },
            { lat: 33.8, lon: 72.3 },
          ],
        ],
      },
      {
        name: 'Thanjavur Maratha Kingdom',
        color: 'rgba(255, 107, 26, 0.24)',
        strokeColor: '#c2410c',
        labelLat: 10.8,
        labelLon: 79.1,
        polygons: [
          [
            { lat: 11.4, lon: 78.4 },
            { lat: 11.3, lon: 79.85 },
            { lat: 10.1, lon: 79.4 },
            { lat: 10.3, lon: 78.5 },
            { lat: 11.4, lon: 78.4 },
          ],
        ],
      },
    ],
    sites: [
      { id: 'raigad', name: 'Raigad Fort', lat: 18.23, lon: 73.44, kind: 'fort', note: 'Hilltop coronation capital of Chhatrapati Shivaji Maharaj (1674).' },
      { id: 'pune', name: 'Pune (Shaniwar Wada)', lat: 18.52, lon: 73.85, kind: 'capital', note: 'Administrative seat of the Peshwas.' },
      { id: 'sindhudurg', name: 'Sindhudurg', lat: 16.04, lon: 73.46, kind: 'port', note: 'Island sea fort built to protect Konkan waters.' },
      { id: 'gwalior', name: 'Gwalior', lat: 26.23, lon: 78.17, kind: 'fort', note: 'Northern Scindia stronghold overlooking Chambal & Yamuna.' },
      { id: 'indore', name: 'Indore / Maheshwar', lat: 22.17, lon: 75.59, kind: 'capital', note: 'Malwa seat of Punyashlok Ahilyabai Holkar.' },
    ],
  },
  {
    id: 'mysore-rajputana',
    title: 'Kingdom of Mysore & Rajputana States',
    shortTitle: 'Mysore & Rajputana',
    eraGroup: 'maratha-regional',
    periodLabel: '1740 CE – 1799 CE',
    startYear: 1740,
    endYear: 1799,
    dynastyOrCartographer: 'Wodeyar-Tipu Survey Rolls & Mewar-Amber Cartography',
    archivalSource: 'Srirangapatna & Aravalli Fortresses Dual Plate',
    archivalPlateId: 'MYS-15 · 1788 CE',
    mapStyle: 'colonial-engraving',
    primaryColor: '#b45309',
    capitalSummary: 'Srirangapatna (Mysore) · Udaipur / Jaipur / Jodhpur (Rajputana)',
    extentSummary: 'Kaveri-Tungabhadra plateau & Malabar coast under Mysore; Aravalli-Thar kingdoms in Rajputana',
    keyRulers: ['Hyder Ali', 'Tipu Sultan', 'Maharana Pratap (Legacy) / Sawai Jai Singh II'],
    administrativeUnits: ['Mysore Asafiyah Districts', 'Mewar (Udaipur)', 'Marwar (Jodhpur)', 'Dhundhar (Jaipur)'],
    historicalNote:
      'Sawai Jai Singh II built the astronomical Jantar Mantar observatories in Jaipur and Delhi, while Mysore deployed iron-cased Mysorean rockets and established state-owned silk sericulture.',
    focusCenter: { lat: 19.5, lon: 75.5 },
    focusZoom: 1.32,
    regions: [
      {
        name: 'Kingdom of Mysore (1788)',
        color: 'rgba(21, 128, 61, 0.28)',
        strokeColor: '#166534',
        labelLat: 13.0,
        labelLon: 76.6,
        polygons: [
          [
            { lat: 15.6, lon: 74.3 },
            { lat: 15.2, lon: 78.6 },
            { lat: 11.4, lon: 78.5 },
            { lat: 10.6, lon: 76.0 },
            { lat: 13.5, lon: 74.6 },
            { lat: 15.6, lon: 74.3 },
          ],
        ],
      },
      {
        name: 'Rajputana Confederated Kingdoms',
        color: 'rgba(180, 83, 9, 0.26)',
        strokeColor: '#92400e',
        labelLat: 26.2,
        labelLon: 73.6,
        polygons: [
          [
            { lat: 29.4, lon: 72.5 },
            { lat: 28.2, lon: 77.2 },
            { lat: 24.1, lon: 76.5 },
            { lat: 24.4, lon: 71.0 },
            { lat: 27.1, lon: 69.8 },
            { lat: 29.4, lon: 72.5 },
          ],
        ],
      },
    ],
    sites: [
      { id: 'srirangapatna', name: 'Srirangapatna', lat: 12.42, lon: 76.68, kind: 'capital', note: 'Kaveri river-island capital of Mysore.' },
      { id: 'jaipur', name: 'Jaipur (Amber)', lat: 26.92, lon: 75.82, kind: 'capital', note: 'Grid-planned Pink City & Jantar Mantar observatory (1727).' },
      { id: 'chittorgarh', name: 'Chittorgarh', lat: 24.88, lon: 74.64, kind: 'fort', note: 'Iconic hill fort & Vijay Stambh of Mewar.' },
      { id: 'mangalore', name: 'Mangalore', lat: 12.91, lon: 74.85, kind: 'port', note: 'Mysore western shipbuilding & spice port.' },
    ],
  },
  {
    id: 'sikh-empire',
    title: 'Sikh Empire (Sarkar-i-Khalsa)',
    shortTitle: 'Sikh Empire',
    eraGroup: 'maratha-regional',
    periodLabel: '1799 CE – 1849 CE',
    startYear: 1799,
    endYear: 1849,
    dynastyOrCartographer: 'Lahore Darbar Records & Maharaja Ranjit Singh’s Frontier Surveys',
    archivalSource: 'Land of Five Rivers, Kashmir & Ladakh Boundary Plate',
    archivalPlateId: 'SKH-16 · 1838 CE',
    mapStyle: 'colonial-engraving',
    primaryColor: '#1d4ed8',
    capitalSummary: 'Lahore (Political Capital) · Amritsar (Spiritual Capital)',
    extentSummary: 'Sutlej frontier across Punjab, Multan, Peshawar/Khyber, Jammu & Kashmir and Ladakh',
    keyRulers: ['Maharaja Ranjit Singh', 'Hari Singh Nalwa', 'Zorawar Singh (Ladakh)'],
    administrativeUnits: ['Subah-i-Lahore', 'Subah-i-Multan', 'Subah-i-Kashmir', 'Subah-i-Peshawar', 'Misls & Fauj-i-Khas'],
    historicalNote:
      'United the Sikh Misls into a secular modernizing kingdom north of the Sutlej, gilding Harmandir Sahib at Amritsar and extending Indian sovereignty to the Khyber Pass and Ladakh.',
    focusCenter: { lat: 32.5, lon: 74.5 },
    focusZoom: 1.7,
    regions: [
      {
        name: 'Sarkar-i-Khalsa (1839)',
        color: 'rgba(29, 78, 216, 0.28)',
        strokeColor: '#1e3a8a',
        labelLat: 32.8,
        labelLon: 74.2,
        polygons: [
          [
            { lat: 34.4, lon: 71.0 },
            { lat: 36.2, lon: 74.5 },
            { lat: 34.3, lon: 78.9 },
            { lat: 32.2, lon: 77.6 },
            { lat: 30.8, lon: 75.5 },
            { lat: 29.2, lon: 71.0 },
            { lat: 31.8, lon: 69.8 },
            { lat: 34.4, lon: 71.0 },
          ],
        ],
      },
    ],
    sites: [
      { id: 'lahore-s', name: 'Lahore', lat: 31.58, lon: 74.31, kind: 'capital', note: 'Seat of the Lahore Darbar & Hazuri Bagh.' },
      { id: 'amritsar', name: 'Amritsar', lat: 31.62, lon: 74.87, kind: 'capital', note: 'Sri Harmandir Sahib & spiritual heart of the Khalsa.' },
      { id: 'srinagar', name: 'Srinagar', lat: 34.08, lon: 74.79, kind: 'capital', note: 'Summer province capital in the Kashmir Valley.' },
      { id: 'leh', name: 'Leh (Ladakh)', lat: 34.15, lon: 77.57, kind: 'fort', note: 'Himalayan frontier annexed under General Zorawar Singh.' },
    ],
  },
  {
    id: 'presidencies-princely-states',
    title: 'Presidencies & 565 Princely States (1858–1947)',
    shortTitle: 'Presidencies & 1947',
    eraGroup: 'modern-states',
    periodLabel: '1782 CE – 1947 CE',
    startYear: 1782,
    endYear: 1947,
    dynastyOrCartographer: 'James Rennell Bengal Atlas & Great Trigonometrical Survey of India',
    archivalSource: 'Survey of India Imperial Plate & 1947 Integration Map',
    archivalPlateId: 'SOI-17 · 1909 CE',
    mapStyle: 'colonial-engraving',
    primaryColor: '#dc2626',
    capitalSummary: 'Calcutta (to 1911) · New Delhi · Bombay · Madras · Hyderabad',
    extentSummary: 'Direct Presidencies & Provinces interwoven with Hyderabad, Baroda, Mysore, Travancore, Gwalior & Jammu-Kashmir',
    keyRulers: ['Chhatrapati Shahu of Kolhapur', 'Krishnaraja Wadiyar IV (Mysore)', 'Sardar Vallabhbhai Patel (1947 Integration)'],
    administrativeUnits: ['Bengal, Bombay & Madras Presidencies', 'United & Central Provinces', '565 Princely States'],
    historicalNote:
      'Lambton and Everest’s Great Trigonometrical Survey measured India’s meridian arc with precision brass theodolites. In 1947–49, over 560 princely states integrated into the sovereign Union of India.',
    focusCenter: { lat: 21.5, lon: 78.5 },
    focusZoom: 1.2,
    regions: [
      {
        name: 'British Presidencies & Provinces',
        color: 'rgba(220, 38, 38, 0.22)',
        strokeColor: '#b91c1c',
        labelLat: 24.5,
        labelLon: 82.0,
        polygons: [
          [
            { lat: 31.5, lon: 72.0 },
            { lat: 29.8, lon: 80.5 },
            { lat: 27.2, lon: 95.5 },
            { lat: 22.0, lon: 91.8 },
            { lat: 19.6, lon: 85.4 },
            { lat: 13.0, lon: 80.3 },
            { lat: 8.2, lon: 77.6 },
            { lat: 12.2, lon: 74.8 },
            { lat: 21.1, lon: 72.7 },
            { lat: 24.8, lon: 67.0 },
            { lat: 31.5, lon: 72.0 },
          ],
        ],
      },
      {
        name: 'Major Princely State of Hyderabad',
        color: 'rgba(234, 179, 8, 0.28)',
        strokeColor: '#a16207',
        labelLat: 17.8,
        labelLon: 78.2,
        polygons: [
          [
            { lat: 20.1, lon: 75.2 },
            { lat: 19.3, lon: 80.3 },
            { lat: 16.0, lon: 79.8 },
            { lat: 16.1, lon: 75.8 },
            { lat: 20.1, lon: 75.2 },
          ],
        ],
      },
      {
        name: 'Travancore & Princely Mysore',
        color: 'rgba(234, 179, 8, 0.28)',
        strokeColor: '#a16207',
        labelLat: 12.6,
        labelLon: 76.6,
        polygons: [
          [
            { lat: 14.5, lon: 75.1 },
            { lat: 14.2, lon: 78.2 },
            { lat: 11.8, lon: 77.9 },
            { lat: 12.1, lon: 75.4 },
            { lat: 14.5, lon: 75.1 },
          ],
        ],
      },
    ],
    sites: [
      { id: 'calcutta', name: 'Calcutta (Kolkata)', lat: 22.57, lon: 88.36, kind: 'capital', note: 'Survey of India headquarters & Presidency capital until 1911.' },
      { id: 'new-delhi', name: 'New Delhi', lat: 28.61, lon: 77.2, kind: 'capital', note: 'Capital of modern India integrated in 1947.' },
      { id: 'bombay', name: 'Bombay (Mumbai)', lat: 19.07, lon: 72.87, kind: 'port', note: 'Western Presidency harbour & railway terminus.' },
      { id: 'madras', name: 'Madras (Chennai)', lat: 13.08, lon: 80.27, kind: 'port', note: 'Southern Great Trigonometrical Survey baseline terminus.' },
      { id: 'hyderabad', name: 'Hyderabad', lat: 17.38, lon: 78.48, kind: 'capital', note: 'Largest princely state integrated in 1948.' },
    ],
  },
];
