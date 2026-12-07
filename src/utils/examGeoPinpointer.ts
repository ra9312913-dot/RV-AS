// Social Studies & History Textbook Exam Location Gazetteer & Offline PDF Scanner
// Extracts exam-important Indian places, page citations, and sentences from uploaded textbooks.

import type { BookItem } from '../types';

export type ExamCategory =
  | 'freedom'
  | 'ancient'
  | 'dams'
  | 'energy'
  | 'ports-industry'
  | 'landforms';

export interface ExamGeoPlace {
  id: string;
  name: string;
  aliases: string[];
  lat: number;
  lon: number;
  category: ExamCategory;
  examNote: string;
  stateOrRegion: string;
  corePack?: string;
}

export interface ExamLocationHit {
  place: ExamGeoPlace;
  bookId: string;
  bookTitle: string;
  pagesFound: number[];
  hitCount: number;
  excerpts: Array<{ page: number; snippet: string }>;
  pinned: boolean;
}

export const EXAM_CATEGORY_META: Record<
  ExamCategory,
  { label: string; color: string; badge: string }
> = {
  freedom: { label: 'Freedom & INC', color: '#ff6b1a', badge: 'INC / Freedom' },
  ancient: { label: 'Ancient & Medieval', color: '#b45309', badge: 'Heritage' },
  dams: { label: 'Dams & Rivers', color: '#1d4ed8', badge: 'Dam Project' },
  energy: { label: 'Energy & Minerals', color: '#0f766e', badge: 'Power / Ore' },
  'ports-industry': { label: 'Ports & Industry', color: '#7c2d12', badge: 'Port / Plant' },
  landforms: { label: 'Physical Geography', color: '#15803d', badge: 'Geography' },
};

export const EXAM_PRESET_PACKS: Array<{
  id: string;
  label: string;
  categories?: ExamCategory[];
  placeIds?: string[];
}> = [
  {
    id: 'cbse-history-10',
    label: 'Nationalism in India (INC & Satyagraha)',
    placeIds: [
      'calcutta-inc',
      'nagpur-inc',
      'madras-inc',
      'lahore-inc',
      'champaran',
      'kheda',
      'ahmedabad-mill',
      'amritsar-jb',
      'chauri-chaura',
      'dandi',
      'bardoli',
    ],
  },
  {
    id: 'cbse-dams-10',
    label: 'Major Dams & Multipurpose Projects',
    categories: ['dams'],
  },
  {
    id: 'cbse-energy-10',
    label: 'Nuclear, Thermal, Oil & Coal Fields',
    categories: ['energy'],
  },
  {
    id: 'cbse-ports-steel',
    label: 'Major Seaports & Iron-Steel Plants',
    categories: ['ports-industry'],
  },
  {
    id: 'ancient-harappan',
    label: 'Harappan, Ashokan & Medieval Exam Sites',
    categories: ['ancient'],
  },
];

// Meticulously verified Indian Social Studies Board Exam Gazetteer (Lat / Lon accurate to city/site)
export const INDIA_EXAM_GAZETTEER: ExamGeoPlace[] = [
  // Freedom Struggle & Congress Sessions (NCERT Class 8 / 10 / 12)
  {
    id: 'calcutta-inc',
    name: 'Kolkata (Calcutta)',
    aliases: ['Calcutta', 'Kolkata'],
    lat: 22.5726,
    lon: 88.3639,
    category: 'freedom',
    stateOrRegion: 'West Bengal',
    examNote: 'Sept 1920 Special INC Session (Non-Cooperation proposal) & Netaji Airport / Port.',
  },
  {
    id: 'nagpur-inc',
    name: 'Nagpur',
    aliases: ['Nagpur'],
    lat: 21.1458,
    lon: 79.0882,
    category: 'freedom',
    stateOrRegion: 'Maharashtra',
    examNote: 'Dec 1920 INC Session ratifying Non-Cooperation Movement; Zero Mile centre of India.',
  },
  {
    id: 'madras-inc',
    name: 'Chennai (Madras)',
    aliases: ['Madras', 'Chennai', 'Meenambakkam'],
    lat: 13.0827,
    lon: 80.2707,
    category: 'freedom',
    stateOrRegion: 'Tamil Nadu',
    examNote: '1927 INC Session (Simon boycott resolution), ancient Coromandel harbour & Meenambakkam.',
  },
  {
    id: 'lahore-inc',
    name: 'Lahore',
    aliases: ['Lahore'],
    lat: 31.5497,
    lon: 74.3436,
    category: 'freedom',
    stateOrRegion: 'Punjab (Hist.)',
    examNote: 'Dec 1929 Purna Swaraj (Complete Independence) INC Session on the Ravi banks.',
  },
  {
    id: 'champaran',
    name: 'Champaran (Motihari)',
    aliases: ['Champaran', 'Motihari'],
    lat: 26.647,
    lon: 84.916,
    category: 'freedom',
    stateOrRegion: 'Bihar',
    examNote: '1917: Mahatma Gandhi’s first Satyagraha in India against the Tinkathia indigo system.',
  },
  {
    id: 'kheda',
    name: 'Kheda',
    aliases: ['Kheda', 'Kaira'],
    lat: 22.752,
    lon: 72.685,
    category: 'freedom',
    stateOrRegion: 'Gujarat',
    examNote: '1917–18 Peasant Satyagraha demanding revenue relaxation after crop failure & plague.',
  },
  {
    id: 'ahmedabad-mill',
    name: 'Ahmedabad (Sabarmati)',
    aliases: ['Ahmedabad', 'Sabarmati'],
    lat: 23.0225,
    lon: 72.5714,
    category: 'freedom',
    stateOrRegion: 'Gujarat',
    examNote: '1918 Cotton Mill Workers Satyagraha & Sabarmati Ashram (starting point of Dandi March).',
  },
  {
    id: 'amritsar-jb',
    name: 'Amritsar (Jallianwala Bagh)',
    aliases: ['Amritsar', 'Jallianwala', 'Raja Sansi'],
    lat: 31.6206,
    lon: 74.8801,
    category: 'freedom',
    stateOrRegion: 'Punjab',
    examNote: '13 April 1919 Jallianwala Bagh tragedy during Baisakhi; Sri Guru Ram Dass Jee / Raja Sansi Airport.',
  },
  {
    id: 'chauri-chaura',
    name: 'Chauri Chaura',
    aliases: ['Chauri Chaura', 'Chauri-Chaura'],
    lat: 26.646,
    lon: 83.591,
    category: 'freedom',
    stateOrRegion: 'Uttar Pradesh',
    examNote: 'Feb 1922 incident in Gorakhpur district after which Gandhiji called off Non-Cooperation.',
  },
  {
    id: 'dandi',
    name: 'Dandi',
    aliases: ['Dandi'],
    lat: 20.888,
    lon: 72.801,
    category: 'freedom',
    stateOrRegion: 'Gujarat',
    examNote: '6 April 1930: Gandhiji broke the Salt Law, launching the Civil Disobedience Movement.',
  },
  {
    id: 'bardoli',
    name: 'Bardoli',
    aliases: ['Bardoli'],
    lat: 21.123,
    lon: 73.112,
    category: 'freedom',
    stateOrRegion: 'Gujarat',
    examNote: '1928 Peasant Satyagraha led by Vallabhbhai Patel (earned title "Sardar").',
  },
  {
    id: 'surat',
    name: 'Surat',
    aliases: ['Surat'],
    lat: 21.1702,
    lon: 72.8311,
    category: 'freedom',
    stateOrRegion: 'Gujarat',
    examNote: '1907 INC Split (Moderates vs Extremists); historic Mughal port & textile/diamond hub.',
  },
  {
    id: 'jhansi',
    name: 'Jhansi',
    aliases: ['Jhansi'],
    lat: 25.4484,
    lon: 78.5685,
    category: 'freedom',
    stateOrRegion: 'Uttar Pradesh',
    examNote: 'Key centre of the 1857 Revolt led by Rani Lakshmibai; East-West/North-South corridor junction.',
  },
  {
    id: 'meerut',
    name: 'Meerut',
    aliases: ['Meerut'],
    lat: 28.9845,
    lon: 77.7064,
    category: 'freedom',
    stateOrRegion: 'Uttar Pradesh',
    examNote: '10 May 1857 sepoy uprising that triggered the First War of Independence toward Delhi.',
  },
  {
    id: 'barrackpore',
    name: 'Barrackpore',
    aliases: ['Barrackpore', 'Barrackpur'],
    lat: 22.767,
    lon: 88.368,
    category: 'freedom',
    stateOrRegion: 'West Bengal',
    examNote: 'March 1857: Mangal Pandey challenged greased cartridges at the Barrackpore cantonment.',
  },
  {
    id: 'lucknow',
    name: 'Lucknow (Awadh)',
    aliases: ['Lucknow', 'Awadh', 'Oudh'],
    lat: 26.8467,
    lon: 80.9462,
    category: 'freedom',
    stateOrRegion: 'Uttar Pradesh',
    examNote: '1857 Revolt led by Begum Hazrat Mahal; 1916 Lucknow Pact (INC & Muslim League).',
  },
  {
    id: 'kanpur',
    name: 'Kanpur',
    aliases: ['Kanpur', 'Cawnpore'],
    lat: 26.4499,
    lon: 80.3319,
    category: 'freedom',
    stateOrRegion: 'Uttar Pradesh',
    examNote: '1857 Revolt centre under Nana Saheb; major leather & textile industrial city on the Ganga.',
  },
  {
    id: 'kakori',
    name: 'Kakori',
    aliases: ['Kakori'],
    lat: 26.876,
    lon: 80.788,
    category: 'freedom',
    stateOrRegion: 'Uttar Pradesh',
    examNote: '1925 HRA train action involving Ram Prasad Bismil & Ashfaqulla Khan.',
  },
  {
    id: 'pune',
    name: 'Pune (Poona)',
    aliases: ['Pune', 'Poona'],
    lat: 18.5204,
    lon: 73.8567,
    category: 'freedom',
    stateOrRegion: 'Maharashtra',
    examNote: 'Peshwa seat, 1932 Poona Pact (Yerawada) & major IT / Automobile / Software Park.',
  },
  {
    id: 'delhi',
    name: 'Delhi / New Delhi',
    aliases: ['New Delhi', 'Indraprastha', 'Delhi'],
    lat: 28.6139,
    lon: 77.209,
    category: 'freedom',
    stateOrRegion: 'Delhi NCT',
    examNote: 'Imperial & Modern Capital, 1857 epicentre, Red Fort / INA trials & Indira Gandhi Airport.',
  },

  // Ancient & Medieval Heritage Exam Locations (Class 6, 7, 12 History)
  {
    id: 'harappa',
    name: 'Harappa',
    aliases: ['Harappa'],
    lat: 30.628,
    lon: 72.865,
    category: 'ancient',
    stateOrRegion: 'Punjab (Indus Basin)',
    examNote: 'First discovered Indus Valley Civilization site (1921, Daya Ram Sahni) along River Ravi.',
  },
  {
    id: 'mohenjodaro',
    name: 'Mohenjo-daro',
    aliases: ['Mohenjo-daro', 'Mohenjodaro', 'Mohenjo Daro'],
    lat: 27.329,
    lon: 68.138,
    category: 'ancient',
    stateOrRegion: 'Sindh (Indus Basin)',
    examNote: 'Great Bath, Great Granary & Dancing Girl (1922, R.D. Banerji) along River Indus.',
  },
  {
    id: 'lothal',
    name: 'Lothal',
    aliases: ['Lothal'],
    lat: 22.522,
    lon: 72.249,
    category: 'ancient',
    stateOrRegion: 'Gujarat',
    examNote: 'Harappan tidal dockyard, bead-making workshop & maritime trade gateway on Gulf of Khambhat.',
  },
  {
    id: 'dholavira',
    name: 'Dholavira',
    aliases: ['Dholavira'],
    lat: 23.886,
    lon: 70.212,
    category: 'ancient',
    stateOrRegion: 'Gujarat (Kutch)',
    examNote: 'Three-part fortified Harappan city in Rann of Kutch famous for water reservoirs & signboard.',
  },
  {
    id: 'kalibangan',
    name: 'Kalibangan',
    aliases: ['Kalibangan'],
    lat: 29.472,
    lon: 74.13,
    category: 'ancient',
    stateOrRegion: 'Rajasthan',
    examNote: 'Indus site along Ghaggar famous for ploughed field furrows & fire altars.',
  },
  {
    id: 'rakhigarhi',
    name: 'Rakhigarhi',
    aliases: ['Rakhigarhi'],
    lat: 29.288,
    lon: 76.112,
    category: 'ancient',
    stateOrRegion: 'Haryana',
    examNote: 'Largest mature Harappan metropolis inside India on the Saraswati-Ghaggar plain.',
  },
  {
    id: 'pataliputra',
    name: 'Pataliputra (Patna)',
    aliases: ['Pataliputra', 'Patliputra', 'Patna'],
    lat: 25.5941,
    lon: 85.1376,
    category: 'ancient',
    stateOrRegion: 'Bihar',
    examNote: 'Imperial capital of Magadha, Nandas, Mauryas & Guptas; visited by Megasthenes.',
  },
  {
    id: 'sarnath',
    name: 'Sarnath / Varanasi',
    aliases: ['Sarnath', 'Varanasi', 'Banaras', 'Kashi'],
    lat: 25.381,
    lon: 83.021,
    category: 'ancient',
    stateOrRegion: 'Uttar Pradesh',
    examNote: 'Buddha’s first sermon (Dharmachakra) & Ashoka’s Lion Capital (India’s National Emblem).',
  },
  {
    id: 'sanchi',
    name: 'Sanchi',
    aliases: ['Sanchi'],
    lat: 23.4793,
    lon: 77.7397,
    category: 'ancient',
    stateOrRegion: 'Madhya Pradesh',
    examNote: 'Great Stupa built by Emperor Ashoka with four carved Torana gateways.',
  },
  {
    id: 'bodhgaya',
    name: 'Bodh Gaya (Gaya)',
    aliases: ['Bodh Gaya', 'Bodhgaya', 'Gaya'],
    lat: 24.6961,
    lon: 84.987,
    category: 'ancient',
    stateOrRegion: 'Bihar',
    examNote: 'Site where Siddhartha Gautama attained Enlightenment under the Bodhi tree.',
  },
  {
    id: 'nalanda',
    name: 'Nalanda',
    aliases: ['Nalanda'],
    lat: 25.136,
    lon: 85.443,
    category: 'ancient',
    stateOrRegion: 'Bihar',
    examNote: 'Ancient residential Mahavihara university (Gupta period) described by Xuanzang.',
  },
  {
    id: 'ujjain',
    name: 'Ujjain (Avanti)',
    aliases: ['Ujjain', 'Avanti', 'Ujjayini'],
    lat: 23.1765,
    lon: 75.7885,
    category: 'ancient',
    stateOrRegion: 'Madhya Pradesh',
    examNote: 'Mahajanapada capital on Shipra River; ancient Indian prime meridian & Malwa trade crossroads.',
  },
  {
    id: 'dhauli',
    name: 'Kalinga (Dhauli / Bhubaneswar)',
    aliases: ['Kalinga', 'Dhauli', 'Bhubaneswar', 'Tosali'],
    lat: 20.192,
    lon: 85.839,
    category: 'ancient',
    stateOrRegion: 'Odisha',
    examNote: 'Site of Ashoka’s 261 BCE Kalinga War that inspired Dhamma-vijaya; Rock Edict site.',
  },
  {
    id: 'thanjavur',
    name: 'Thanjavur (Tanjore)',
    aliases: ['Thanjavur', 'Tanjore'],
    lat: 10.787,
    lon: 79.1378,
    category: 'ancient',
    stateOrRegion: 'Tamil Nadu',
    examNote: 'Chola capital & Brihadishvara Temple (Rajaraja Chola I) on the Kaveri Delta.',
  },
  {
    id: 'hampi',
    name: 'Hampi (Vijayanagara)',
    aliases: ['Hampi', 'Vijayanagara', 'Vijayanagar'],
    lat: 15.335,
    lon: 76.46,
    category: 'ancient',
    stateOrRegion: 'Karnataka',
    examNote: '14th–16th c. capital of Vijayanagara Empire on the Tungabhadra River (UNESCO World Heritage).',
  },
  {
    id: 'fatehpursikri',
    name: 'Fatehpur Sikri / Agra',
    aliases: ['Fatehpur Sikri', 'Agra'],
    lat: 27.1767,
    lon: 78.0081,
    category: 'ancient',
    stateOrRegion: 'Uttar Pradesh',
    examNote: 'Mughal Imperial Capital (Akbar’s Buland Darwaza, Ibadat Khana & Taj Mahal at Agra).',
  },
  {
    id: 'panipat',
    name: 'Panipat',
    aliases: ['Panipat'],
    lat: 29.3909,
    lon: 76.9635,
    category: 'ancient',
    stateOrRegion: 'Haryana',
    examNote: 'Three decisive Battles of India (1526 Babur, 1556 Akbar/Hemu, 1761 Marathas/Abdali).',
  },
  {
    id: 'plassey',
    name: 'Plassey (Palashi)',
    aliases: ['Plassey', 'Palashi'],
    lat: 23.799,
    lon: 88.254,
    category: 'ancient',
    stateOrRegion: 'West Bengal',
    examNote: '1757 Battle of Plassey on Bhagirathi river marking start of East India Company political rule.',
  },
  {
    id: 'buxar',
    name: 'Buxar',
    aliases: ['Buxar'],
    lat: 25.5647,
    lon: 83.9777,
    category: 'ancient',
    stateOrRegion: 'Bihar',
    examNote: '1764 Battle of Buxar granting EIC the Diwani rights of Bengal, Bihar & Odisha (Treaty of Allahabad).',
  },
  {
    id: 'madurai',
    name: 'Madurai',
    aliases: ['Madurai'],
    lat: 9.9252,
    lon: 78.1198,
    category: 'ancient',
    stateOrRegion: 'Tamil Nadu',
    examNote: 'Pandya capital on River Vaigai & home of the Sangam Tamil academies.',
  },
  {
    id: 'ajanta',
    name: 'Ajanta & Ellora',
    aliases: ['Ajanta', 'Ellora'],
    lat: 20.5519,
    lon: 75.7033,
    category: 'ancient',
    stateOrRegion: 'Maharashtra',
    examNote: 'Rock-cut Buddhist/Hindu/Jain cave architecture & Kailasanatha temple (Satavahana–Rashtrakuta).',
  },

  // Geography Class 10: Major Dams & Multipurpose River Valley Projects
  {
    id: 'salal',
    name: 'Salal Dam',
    aliases: ['Salal'],
    lat: 33.146,
    lon: 74.812,
    category: 'dams',
    stateOrRegion: 'Jammu & Kashmir',
    examNote: 'Major hydroelectric dam built on the Chenab River in Reasi district, J&K.',
  },
  {
    id: 'bhakra-nangal',
    name: 'Bhakra Nangal Dam',
    aliases: ['Bhakra', 'Nangal', 'Gobind Sagar'],
    lat: 31.411,
    lon: 76.433,
    category: 'dams',
    stateOrRegion: 'Himachal / Punjab',
    examNote: 'Highest straight gravity dam on Sutlej River (Gobind Sagar reservoir), NCERT Class 10 Map.',
  },
  {
    id: 'tehri',
    name: 'Tehri Dam',
    aliases: ['Tehri'],
    lat: 30.377,
    lon: 78.48,
    category: 'dams',
    stateOrRegion: 'Uttarakhand',
    examNote: 'India’s tallest rock/earth-fill dam (260.5 m) on the Bhagirathi River.',
  },
  {
    id: 'ranapratap',
    name: 'Rana Pratap Sagar Dam',
    aliases: ['Rana Pratap Sagar', 'Chambal Project'],
    lat: 24.918,
    lon: 75.581,
    category: 'dams',
    stateOrRegion: 'Rajasthan',
    examNote: 'Key multipurpose dam across the Chambal River near Rawatbhata, Rajasthan.',
  },
  {
    id: 'sardar-sarovar',
    name: 'Sardar Sarovar Dam',
    aliases: ['Sardar Sarovar', 'Kevadia'],
    lat: 21.83,
    lon: 73.749,
    category: 'dams',
    stateOrRegion: 'Gujarat',
    examNote: 'Terminal dam on the Narmada River supplying irrigation to Gujarat, MP, Maharashtra & Rajasthan.',
  },
  {
    id: 'hirakud',
    name: 'Hirakud Dam',
    aliases: ['Hirakud'],
    lat: 21.57,
    lon: 83.871,
    category: 'dams',
    stateOrRegion: 'Odisha',
    examNote: 'World’s longest earthen dam across the Mahanadi River near Sambalpur.',
  },
  {
    id: 'nagarjuna-sagar',
    name: 'Nagarjuna Sagar Dam',
    aliases: ['Nagarjuna Sagar', 'Nagarjunasagar'],
    lat: 16.575,
    lon: 79.312,
    category: 'dams',
    stateOrRegion: 'Telangana / Andhra Pradesh',
    examNote: 'Masonry dam across the Krishna River along the Telangana–AP border.',
  },
  {
    id: 'tungabhadra-dam',
    name: 'Tungabhadra Dam',
    aliases: ['Tungabhadra Dam', 'Pampa Sagar'],
    lat: 15.263,
    lon: 76.334,
    category: 'dams',
    stateOrRegion: 'Karnataka',
    examNote: 'Multipurpose dam across the Tungabhadra (Krishna tributary) near Ballari/Hampi.',
  },
  {
    id: 'mettur-dam',
    name: 'Mettur Dam',
    aliases: ['Mettur'],
    lat: 11.799,
    lon: 77.801,
    category: 'dams',
    stateOrRegion: 'Tamil Nadu',
    examNote: 'Stanley Reservoir dam across the Kaveri River.',
  },
  {
    id: 'damodar-valley',
    name: 'Damodar Valley (Maithon / Panchet)',
    aliases: ['Damodar', 'Maithon', 'Panchet'],
    lat: 23.786,
    lon: 86.815,
    category: 'dams',
    stateOrRegion: 'Jharkhand / W. Bengal',
    examNote: 'Independent India’s first multipurpose river valley corporation (DVC, 1948) on River Damodar.',
  },

  // Geography: Coal, Oil, Minerals & Power Stations (Thermal + Nuclear)
  {
    id: 'digboi',
    name: 'Digboi Oilfield',
    aliases: ['Digboi'],
    lat: 27.383,
    lon: 95.617,
    category: 'energy',
    stateOrRegion: 'Assam',
    examNote: 'Asia’s oldest oil refinery & producing oilfield (1901) in Upper Assam.',
  },
  {
    id: 'naharkatiya',
    name: 'Naharkatiya',
    aliases: ['Naharkatiya'],
    lat: 27.283,
    lon: 95.333,
    category: 'energy',
    stateOrRegion: 'Assam',
    examNote: 'Major onshore Assam petroleum & natural gas basin.',
  },
  {
    id: 'mumbai-high',
    name: 'Mumbai High (Offshore)',
    aliases: ['Mumbai High', 'Bombay High', 'Bassein'],
    lat: 19.4,
    lon: 71.35,
    category: 'energy',
    stateOrRegion: 'Arabian Sea (Maharashtra Offshore)',
    examNote: 'India’s largest offshore crude oil & natural gas field in the Arabian Sea.',
  },
  {
    id: 'ankleshwar',
    name: 'Ankleshwar',
    aliases: ['Ankleshwar', 'Kalol'],
    lat: 21.626,
    lon: 73.012,
    category: 'energy',
    stateOrRegion: 'Gujarat',
    examNote: 'Major Gujarat onshore oil & petrochemical belt in the Narmada-Khambhat basin.',
  },
  {
    id: 'jharia',
    name: 'Jharia & Bokaro Coalfields',
    aliases: ['Jharia', 'Bokaro', 'Dhanbad'],
    lat: 23.74,
    lon: 86.41,
    category: 'energy',
    stateOrRegion: 'Jharkhand',
    examNote: 'Premier coking coal belt in the Damodar Valley & major public-sector steel plant.',
  },
  {
    id: 'raniganj',
    name: 'Raniganj Coalfield',
    aliases: ['Raniganj'],
    lat: 23.62,
    lon: 87.12,
    category: 'energy',
    stateOrRegion: 'West Bengal',
    examNote: 'India’s oldest coal mining area in the Damodar basin.',
  },
  {
    id: 'talcher',
    name: 'Talcher Coalfield',
    aliases: ['Talcher'],
    lat: 20.95,
    lon: 85.22,
    category: 'energy',
    stateOrRegion: 'Odisha',
    examNote: 'Major non-coking coal & super thermal power zone in Brahmani valley, Odisha.',
  },
  {
    id: 'neyveli',
    name: 'Neyveli Lignite',
    aliases: ['Neyveli'],
    lat: 11.61,
    lon: 79.48,
    category: 'energy',
    stateOrRegion: 'Tamil Nadu',
    examNote: 'Largest brown-coal (lignite) mine & pithead thermal power complex in South India.',
  },
  {
    id: 'singrauli',
    name: 'Singrauli Thermal & Coal',
    aliases: ['Singrauli'],
    lat: 24.199,
    lon: 82.665,
    category: 'energy',
    stateOrRegion: 'Madhya Pradesh',
    examNote: 'India’s "Energy Capital" — thick coal seams & NTPC super thermal power plant.',
  },
  {
    id: 'korba',
    name: 'Korba (Coal & Thermal / Al)',
    aliases: ['Korba'],
    lat: 22.3595,
    lon: 82.7501,
    category: 'energy',
    stateOrRegion: 'Chhattisgarh',
    examNote: 'Major coal, thermal electricity & aluminium smelting complex in Hasdeo basin.',
  },
  {
    id: 'ramagundam',
    name: 'Ramagundam Thermal',
    aliases: ['Ramagundam', 'Singareni'],
    lat: 18.755,
    lon: 79.513,
    category: 'energy',
    stateOrRegion: 'Telangana',
    examNote: 'South India’s premier NTPC pithead thermal plant along the Godavari valley.',
  },
  {
    id: 'narora',
    name: 'Narora Nuclear Plant',
    aliases: ['Narora'],
    lat: 28.157,
    lon: 78.409,
    category: 'energy',
    stateOrRegion: 'Uttar Pradesh',
    examNote: 'NCERT Exam Nuclear Station situated on the Ganga banks in Bulandshahr, UP.',
  },
  {
    id: 'kakrapar',
    name: 'Kakrapar Nuclear Plant',
    aliases: ['Kakrapar'],
    lat: 21.236,
    lon: 73.35,
    category: 'energy',
    stateOrRegion: 'Gujarat',
    examNote: 'NCERT Exam Nuclear Power Station near Tapi River in Surat district, Gujarat.',
  },
  {
    id: 'tarapur',
    name: 'Tarapur Nuclear Plant',
    aliases: ['Tarapur'],
    lat: 19.829,
    lon: 72.659,
    category: 'energy',
    stateOrRegion: 'Maharashtra',
    examNote: 'India’s first commercial Nuclear Power Station (1969), north of Mumbai.',
  },
  {
    id: 'kaiga',
    name: 'Kaiga Nuclear Plant',
    aliases: ['Kaiga'],
    lat: 14.865,
    lon: 74.439,
    category: 'energy',
    stateOrRegion: 'Karnataka',
    examNote: 'Nuclear Power Station on the Kali River in Uttara Kannada, Karnataka.',
  },
  {
    id: 'kalpakkam',
    name: 'Kalpakkam Nuclear Plant',
    aliases: ['Kalpakkam'],
    lat: 12.556,
    lon: 80.175,
    category: 'energy',
    stateOrRegion: 'Tamil Nadu',
    examNote: 'Madras Atomic Power Station & Fast Breeder Test Reactor south of Chennai.',
  },
  {
    id: 'kudankulam',
    name: 'Kudankulam Nuclear Plant',
    aliases: ['Kudankulam'],
    lat: 8.168,
    lon: 77.712,
    category: 'energy',
    stateOrRegion: 'Tamil Nadu',
    examNote: 'India’s largest Nuclear Power Complex near Tirunelveli / Kanyakumari coast.',
  },
  {
    id: 'bailadila',
    name: 'Bailadila Iron Ore',
    aliases: ['Bailadila'],
    lat: 18.71,
    lon: 81.23,
    category: 'energy',
    stateOrRegion: 'Chhattisgarh',
    examNote: 'Very high-grade hematite iron ore range in Bastar exported via Visakhapatnam Port.',
  },
  {
    id: 'mayurbhanj',
    name: 'Mayurbhanj / Gua Iron Ore',
    aliases: ['Mayurbhanj', 'Badampahar', 'Kudremukh', 'Bellary'],
    lat: 21.93,
    lon: 86.73,
    category: 'energy',
    stateOrRegion: 'Odisha / Karnataka',
    examNote: 'Odisha-Jharkhand high-grade iron ore belt powering Jamshedpur & Rourkela.',
  },

  // Major Iron & Steel Plants, IT Parks & Major Seaports (NCERT Class 10)
  {
    id: 'jamshedpur',
    name: 'Jamshedpur (TISCO)',
    aliases: ['Jamshedpur', 'TISCO', 'Sakchi'],
    lat: 22.8046,
    lon: 86.2029,
    category: 'ports-industry',
    stateOrRegion: 'Jharkhand',
    examNote: 'First modern private steel plant (1907, Tata) at Subarnarekha–Kharkai confluence.',
  },
  {
    id: 'durgapur',
    name: 'Durgapur Steel Plant',
    aliases: ['Durgapur', 'Burnpur', 'Asansol'],
    lat: 23.5204,
    lon: 87.3119,
    category: 'ports-industry',
    stateOrRegion: 'West Bengal',
    examNote: '2nd Five-Year Plan steel plant ("Ruhr of India") on Damodar River with Raniganj coal.',
  },
  {
    id: 'rourkela',
    name: 'Rourkela Steel Plant',
    aliases: ['Rourkela'],
    lat: 22.2604,
    lon: 84.8536,
    category: 'ports-industry',
    stateOrRegion: 'Odisha',
    examNote: 'Public sector integrated steel plant (2nd Five-Year Plan) on Brahmani River.',
  },
  {
    id: 'bhilai',
    name: 'Bhilai Steel Plant',
    aliases: ['Bhilai', 'Durg'],
    lat: 21.1938,
    lon: 81.3509,
    category: 'ports-industry',
    stateOrRegion: 'Chhattisgarh',
    examNote: 'India’s major producer of steel rails fed by Dalli-Rajhara iron ore & Korba coal.',
  },
  {
    id: 'vijayanagar-steel',
    name: 'Vijayanagar / Ballari Steel',
    aliases: ['Vijayanagar Steel', 'Hospet', 'Toranagallu'],
    lat: 15.17,
    lon: 76.68,
    category: 'ports-industry',
    stateOrRegion: 'Karnataka',
    examNote: 'Modern integrated steel plant developed in Karnataka’s iron-rich Ballari–Hospet belt.',
  },
  {
    id: 'salem-steel',
    name: 'Salem Steel Plant',
    aliases: ['Salem'],
    lat: 11.6643,
    lon: 78.146,
    category: 'ports-industry',
    stateOrRegion: 'Tamil Nadu',
    examNote: 'SAIL Special Stainless Steel plant in Tamil Nadu fed by Neyveli lignite.',
  },
  {
    id: 'kandla',
    name: 'Kandla (Deendayal) Port',
    aliases: ['Kandla', 'Deendayal Port'],
    lat: 23.0333,
    lon: 70.2167,
    category: 'ports-industry',
    stateOrRegion: 'Gujarat',
    examNote: 'Tidal port in Gulf of Kutch developed after Independence to ease Mumbai Port’s load.',
  },
  {
    id: 'mumbai-port',
    name: 'Mumbai & Nhava Sheva',
    aliases: ['Mumbai', 'Bombay', 'Nhava Sheva', 'Jawaharlal Nehru Port'],
    lat: 18.95,
    lon: 72.835,
    category: 'ports-industry',
    stateOrRegion: 'Maharashtra',
    examNote: 'India’s largest natural deep-water port, commercial capital & Software Technology Park.',
  },
  {
    id: 'marmagao',
    name: 'Marmagao Port',
    aliases: ['Marmagao', 'Mormugao', 'Goa'],
    lat: 15.409,
    lon: 73.801,
    category: 'ports-industry',
    stateOrRegion: 'Goa',
    examNote: 'Premier western iron-ore exporting natural harbour at Zuari estuary.',
  },
  {
    id: 'new-mangalore',
    name: 'New Mangalore Port',
    aliases: ['New Mangalore', 'Mangalore', 'Mangaluru'],
    lat: 12.927,
    lon: 74.812,
    category: 'ports-industry',
    stateOrRegion: 'Karnataka',
    examNote: 'Major Karnataka port handling Kudremukh iron ore concentrates.',
  },
  {
    id: 'kochi-port',
    name: 'Kochi (Cochin) Port',
    aliases: ['Kochi', 'Cochin', 'Muziris'],
    lat: 9.967,
    lon: 76.267,
    category: 'ports-industry',
    stateOrRegion: 'Kerala',
    examNote: 'Extreme south-western natural lagoon port ("Queen of the Arabian Sea").',
  },
  {
    id: 'tuticorin',
    name: 'Tuticorin (Thoothukudi) Port',
    aliases: ['Tuticorin', 'Thoothukudi', 'Korkai'],
    lat: 8.7642,
    lon: 78.1348,
    category: 'ports-industry',
    stateOrRegion: 'Tamil Nadu',
    examNote: 'Extreme south-eastern natural harbour serving southern Tamil Nadu & Sri Lanka sea trade.',
  },
  {
    id: 'visakhapatnam',
    name: 'Visakhapatnam Port & Steel',
    aliases: ['Visakhapatnam', 'Vizag'],
    lat: 17.6868,
    lon: 83.2185,
    category: 'ports-industry',
    stateOrRegion: 'Andhra Pradesh',
    examNote: 'Deepest land-locked well-protected eastern port (Dolphin’s Nose) + coastal steel plant.',
  },
  {
    id: 'paradip',
    name: 'Paradip Port',
    aliases: ['Paradip', 'Paradeep'],
    lat: 20.265,
    lon: 86.676,
    category: 'ports-industry',
    stateOrRegion: 'Odisha',
    examNote: 'Deep-water Odisha coast port near Mahanadi delta exporting iron ore & coal.',
  },
  {
    id: 'haldia',
    name: 'Haldia Port',
    aliases: ['Haldia'],
    lat: 22.025,
    lon: 88.058,
    category: 'ports-industry',
    stateOrRegion: 'West Bengal',
    examNote: 'Subsidiary deep-water port at Hooghly–Haldia confluence to decongest Kolkata Port.',
  },
  {
    id: 'bengaluru',
    name: 'Bengaluru (IT Hub)',
    aliases: ['Bengaluru', 'Bangalore'],
    lat: 12.9716,
    lon: 77.5946,
    category: 'ports-industry',
    stateOrRegion: 'Karnataka',
    examNote: 'Electronic Capital & premier Software Technology Park on the Mysore/Karnataka Plateau.',
  },
  {
    id: 'hyderabad',
    name: 'Hyderabad',
    aliases: ['Hyderabad', 'Golconda'],
    lat: 17.385,
    lon: 78.4867,
    category: 'ports-industry',
    stateOrRegion: 'Telangana',
    examNote: 'Deccan Software Technology Park, Rajiv Gandhi Airport & historic Qutb Shahi capital.',
  },
  {
    id: 'noida',
    name: 'Noida (Software Park)',
    aliases: ['Noida', 'Gandhinagar', 'Thiruvananthapuram'],
    lat: 28.5355,
    lon: 77.391,
    category: 'ports-industry',
    stateOrRegion: 'Uttar Pradesh (NCR)',
    examNote: 'Major northern India Software Technology Park & electronics manufacturing corridor.',
  },

  // Physical Geography / Soils / Vegetation / Biosphere Exam Points (Class 9 & 10)
  {
    id: 'sundarbans',
    name: 'Sundarbans Delta',
    aliases: ['Sundarbans', 'Sunderbans'],
    lat: 21.95,
    lon: 89.18,
    category: 'landforms',
    stateOrRegion: 'West Bengal',
    examNote: 'World’s largest tidal mangrove delta (Ganga–Brahmaputra mouth) & Royal Bengal Tiger reserve.',
  },
  {
    id: 'chilika',
    name: 'Chilika Lake',
    aliases: ['Chilika', 'Chilka'],
    lat: 19.71,
    lon: 85.32,
    category: 'landforms',
    stateOrRegion: 'Odisha',
    examNote: 'India’s largest brackish-water coastal lagoon south of the Mahanadi delta.',
  },
  {
    id: 'kaziranga',
    name: 'Kaziranga / Brahmaputra Valley',
    aliases: ['Kaziranga', 'Guwahati', 'Assam'],
    lat: 26.577,
    lon: 93.171,
    category: 'landforms',
    stateOrRegion: 'Assam',
    examNote: 'Brahmaputra floodplains, Alluvial soil belt, One-Horned Rhinoceros habitat & tea gardens.',
  },
  {
    id: 'gir-forest',
    name: 'Gir Forest (Kathiawar)',
    aliases: ['Gir Forest', 'Kathiawar', 'Saurashtra'],
    lat: 21.124,
    lon: 70.824,
    category: 'landforms',
    stateOrRegion: 'Gujarat',
    examNote: 'Last natural home of the Asiatic Lion in the Black-soil lava plateau of Saurashtra.',
  },
  {
    id: 'thar-desert',
    name: 'Thar Desert (Jaisalmer)',
    aliases: ['Thar', 'Jaisalmer', 'Bikaner'],
    lat: 26.9157,
    lon: 70.9083,
    category: 'landforms',
    stateOrRegion: 'Rajasthan',
    examNote: 'Great Indian Desert (arid sandy soil, Barchan dunes, Luni seasonal river, <150 mm rain).',
  },
  {
    id: 'chotanagpur',
    name: 'Chota Nagpur Plateau (Ranchi)',
    aliases: ['Chota Nagpur', 'Chotanagpur', 'Ranchi'],
    lat: 23.3441,
    lon: 85.3096,
    category: 'landforms',
    stateOrRegion: 'Jharkhand',
    examNote: 'Mineral Heartland of India (coal, iron, mica, bauxite), drained by Damodar & Subarnarekha.',
  },
  {
    id: 'mawsynram',
    name: 'Shillong / Mawsynram (Meghalaya)',
    aliases: ['Mawsynram', 'Cherrapunji', 'Shillong'],
    lat: 25.298,
    lon: 91.582,
    category: 'landforms',
    stateOrRegion: 'Meghalaya',
    examNote: 'Wettest place on Earth due to funnel-shaped Garo–Khasi–Jaintia Hills trapping Bay of Bengal winds.',
  },
  {
    id: 'nilgiris',
    name: 'Nilgiri Hills (Ooty / Western-Eastern Ghats)',
    aliases: ['Nilgiri', 'Nilgiris', 'Anamudi'],
    lat: 11.41,
    lon: 76.695,
    category: 'landforms',
    stateOrRegion: 'Tamil Nadu / Kerala',
    examNote: 'Tri-junction Biosphere Reserve where the Western Ghats and Eastern Ghats converge.',
  },
  {
    id: 'port-blair',
    name: 'Sri Vijaya Puram (Port Blair)',
    aliases: ['Port Blair', 'Sri Vijaya Puram', 'Andaman', 'Indira Point'],
    lat: 11.6234,
    lon: 92.7265,
    category: 'landforms',
    stateOrRegion: 'Andaman & Nicobar UT',
    examNote: 'Island territory capital & Cellular Jail (Kalapani); Indira Point (6.75°N) is southernmost point.',
  },
  {
    id: 'leh-ladakh',
    name: 'Leh (Ladakh Cold Desert)',
    aliases: ['Leh', 'Ladakh', 'Karakoram', 'Siachen'],
    lat: 34.1526,
    lon: 77.577,
    category: 'landforms',
    stateOrRegion: 'Ladakh UT',
    examNote: 'Trans-Himalayan high-altitude cold desert drained by Upper Indus, Zanskar & Shyok.',
  },
  {
    id: 'mirzapur-ist',
    name: 'Mirzapur / Prayagraj (82°30′E IST)',
    aliases: ['Mirzapur', 'Prayagraj', 'Allahabad'],
    lat: 25.1337,
    lon: 82.5644,
    category: 'landforms',
    stateOrRegion: 'Uttar Pradesh',
    examNote: '82°30′E passes near Mirzapur (Indian Standard Time UTC+05:30); Ganga–Yamuna Sangam at Prayagraj.',
  },
];

export function isSocialStudiesBook(book: BookItem): boolean {
  const hay = `${book.title || ''} ${book.author || ''} ${book.subjectId || ''}`.toLowerCase();
  return /\b(social|history|his|geography|geo|civics|polity|political|ncert|heritage|constitution|india|contemporary|economics|atlas|sst|samajik)\b/.test(
    hay
  );
}

function splitPagesFallback(text: string): string[] {
  const clean = String(text || '').trim();
  if (!clean) return [];
  const chunks: string[] = [];
  const pageLen = 1800;
  for (let i = 0; i < clean.length; i += pageLen) {
    chunks.push(clean.slice(i, i + pageLen));
  }
  return chunks;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractContextSentence(text: string, aliasRegex: RegExp): string {
  const m = aliasRegex.exec(text);
  if (!m) return '';
  const idx = m.index;
  const start = Math.max(0, text.lastIndexOf('.', idx - 1) + 1);
  let end = text.indexOf('.', idx + m[0].length);
  if (end === -1 || end - start > 220) {
    end = Math.min(text.length, idx + 145);
  } else {
    end += 1;
  }
  const snippet = text.slice(start, end).replace(/\s+/g, ' ').trim();
  return snippet.length > 220 ? snippet.slice(0, 217) + '...' : snippet;
}

export function scanBooksForExamLocations(
  books: BookItem[],
  selectedBookId: string = 'all'
): ExamLocationHit[] {
  const targetBooks = books.filter((b) => {
    if (b.kind !== 'textbook') return false;
    if (selectedBookId !== 'all' && b.id !== selectedBookId) return false;
    return true;
  });

  const hitsByPlace = new Map<string, ExamLocationHit>();

  for (const book of targetBooks) {
    const pages =
      Array.isArray(book.pageTexts) && book.pageTexts.length > 0
        ? book.pageTexts
        : splitPagesFallback(book.extractedText || '');

    if (pages.length === 0) continue;

    for (const place of INDIA_EXAM_GAZETTEER) {
      const pattern = place.aliases
        .slice()
        .sort((a, b) => b.length - a.length)
        .map(escapeRegExp)
        .join('|');
      const regex = new RegExp(`\\b(${pattern})\\b`, 'i');

      const matchedPages: number[] = [];
      const excerpts: Array<{ page: number; snippet: string }> = [];
      let totalMatches = 0;

      for (let pIdx = 0; pIdx < pages.length; pIdx++) {
        const rawPage = String(pages[pIdx] || '');
        if (!rawPage) continue;
        if (regex.test(rawPage)) {
          const pageNo = pIdx + 1;
          matchedPages.push(pageNo);
          const allMatches = rawPage.match(new RegExp(`\\b(${pattern})\\b`, 'gi'));
          totalMatches += allMatches ? allMatches.length : 1;
          if (excerpts.length < 3) {
            const sn = extractContextSentence(rawPage, regex);
            if (sn) excerpts.push({ page: pageNo, snippet: sn });
          }
        }
      }

      if (matchedPages.length > 0) {
        const existing = hitsByPlace.get(place.id);
        if (!existing || totalMatches > existing.hitCount) {
          hitsByPlace.set(place.id, {
            place,
            bookId: book.id,
            bookTitle: book.title,
            pagesFound: matchedPages,
            hitCount: totalMatches,
            excerpts,
            pinned: true,
          });
        }
      }
    }
  }

  return Array.from(hitsByPlace.values()).sort((a, b) => b.hitCount - a.hitCount);
}

export function buildPresetExamHits(packId: string): ExamLocationHit[] {
  const pack = EXAM_PRESET_PACKS.find((p) => p.id === packId) || EXAM_PRESET_PACKS[0];
  const places = INDIA_EXAM_GAZETTEER.filter((pl) => {
    if (pack.placeIds) return pack.placeIds.includes(pl.id);
    if (pack.categories) return pack.categories.includes(pl.category);
    return false;
  });
  return places.map((place) => ({
    place,
    bookId: 'board-preset',
    bookTitle: pack.label,
    pagesFound: [],
    hitCount: 1,
    excerpts: [],
    pinned: true,
  }));
}
