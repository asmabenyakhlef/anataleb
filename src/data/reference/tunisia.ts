/**
 * Reference data for Tunisia used by schemas, onboarding pickers and the seed.
 * Institutions are real public universities and faculties; everything about people is synthetic.
 */

export const CITIES = [
  'Tunis',
  'Ariana',
  'Ben Arous',
  'Manouba',
  'Bizerte',
  'Nabeul',
  'Hammamet',
  'Sousse',
  'Monastir',
  'Mahdia',
  'Kairouan',
  'Sfax',
  'Gabès',
  'Médenine',
  'Djerba',
  'Gafsa',
  'Tozeur',
  'Kasserine',
  'Sidi Bouzid',
  'Béja',
  'Jendouba',
  'Le Kef',
  'Siliana',
  'Zaghouan',
  'Tataouine',
  'Kébili',
] as const;
export type City = (typeof CITIES)[number];

export interface University {
  code: string;
  name: string;
  city: City;
  faculties: { code: string; name: string }[];
}

export const UNIVERSITIES: University[] = [
  {
    code: 'UTM',
    name: 'Université de Tunis El Manar',
    city: 'Tunis',
    faculties: [
      { code: 'FST', name: 'Faculté des Sciences de Tunis' },
      { code: 'ENIT', name: "École Nationale d'Ingénieurs de Tunis" },
      { code: 'FSEGT', name: 'Faculté des Sciences Économiques et de Gestion de Tunis' },
      { code: 'FMT', name: 'Faculté de Médecine de Tunis' },
    ],
  },
  {
    code: 'UCAR',
    name: 'Université de Carthage',
    city: 'Ariana',
    faculties: [
      { code: 'INSAT', name: 'Institut National des Sciences Appliquées et de Technologie' },
      { code: 'SUPCOM', name: 'École Supérieure des Communications de Tunis' },
      { code: 'ENSTAB', name: 'École Nationale des Sciences et Technologies Avancées de Borj Cédria' },
      { code: 'IHEC', name: 'Institut des Hautes Études Commerciales de Carthage' },
    ],
  },
  {
    code: 'UMA',
    name: 'Université de la Manouba',
    city: 'Manouba',
    faculties: [
      { code: 'ENSI', name: "École Nationale des Sciences de l'Informatique" },
      { code: 'ISAMM', name: 'Institut Supérieur des Arts Multimédia de la Manouba' },
      { code: 'ESEN', name: "École Supérieure d'Économie Numérique" },
    ],
  },
  {
    code: 'US',
    name: 'Université de Sousse',
    city: 'Sousse',
    faculties: [
      { code: 'ENISO', name: "École Nationale d'Ingénieurs de Sousse" },
      { code: 'ISITCOM', name: "Institut Supérieur d'Informatique et des Techniques de Communication" },
      { code: 'IHECS', name: 'Institut des Hautes Études Commerciales de Sousse' },
      { code: 'FMS', name: 'Faculté de Médecine de Sousse' },
    ],
  },
  {
    code: 'UM',
    name: 'Université de Monastir',
    city: 'Monastir',
    faculties: [
      { code: 'ENIM', name: "École Nationale d'Ingénieurs de Monastir" },
      { code: 'FSM', name: 'Faculté des Sciences de Monastir' },
      { code: 'ISIMM', name: "Institut Supérieur d'Informatique et de Mathématiques de Monastir" },
    ],
  },
  {
    code: 'USF',
    name: 'Université de Sfax',
    city: 'Sfax',
    faculties: [
      { code: 'ENIS', name: "École Nationale d'Ingénieurs de Sfax" },
      { code: 'FSS', name: 'Faculté des Sciences de Sfax' },
      { code: 'FSEGS', name: 'Faculté des Sciences Économiques et de Gestion de Sfax' },
      { code: 'ISIMS', name: "Institut Supérieur d'Informatique et de Multimédia de Sfax" },
    ],
  },
  {
    code: 'UK',
    name: 'Université de Kairouan',
    city: 'Kairouan',
    faculties: [{ code: 'ISIGK', name: "Institut Supérieur d'Informatique et de Gestion de Kairouan" }],
  },
  {
    code: 'UG',
    name: 'Université de Gabès',
    city: 'Gabès',
    faculties: [
      { code: 'ENIG', name: "École Nationale d'Ingénieurs de Gabès" },
      { code: 'ISIMG', name: "Institut Supérieur d'Informatique et de Multimédia de Gabès" },
    ],
  },
];

export const UNIVERSITY_CODES = UNIVERSITIES.map((u) => u.code) as [string, ...string[]];

/** Common student landmarks per city, used for pickup points, ride endpoints and housing areas. */
export const CITY_SPOTS: Partial<Record<City, string[]>> = {
  Tunis: ['Campus El Manar', 'Bab Saadoun', 'Place Barcelone', 'Lafayette', 'Foyer Ibn Charaf'],
  Ariana: ['Cité El Ghazala', 'Ariana Centre', 'Ennasr', 'Foyer El Ghazala'],
  Manouba: ['Campus Manouba', 'Den Den', 'Foyer Manouba'],
  Sousse: ['Sahloul', 'Khezama', 'Bab Bhar', 'Station Louage Sousse', 'Foyer Sahloul', 'Cité Erriadh'],
  Monastir: ['Skanes', 'Centre-ville Monastir', 'Station Métro du Sahel', 'Foyer Monastir'],
  Sfax: ['Route de Soukra', 'Sfax El Jadida', 'Station Louage Sfax', 'Foyer Sfax'],
  Kairouan: ['Raqqada', 'Centre Kairouan'],
  Gabès: ['Cité Universitaire Gabès', 'Centre Gabès'],
  Nabeul: ['Centre Nabeul', 'Station Louage Nabeul'],
  Bizerte: ['Zarzouna', 'Centre Bizerte'],
  Mahdia: ['Hiboun', 'Centre Mahdia'],
};

export const STUDY_SUBJECTS = [
  'Algorithms',
  'Data Structures',
  'Databases',
  'Web Development',
  'Mobile Development',
  'Machine Learning',
  'Networks',
  'Operating Systems',
  'Embedded Systems',
  'Signal Processing',
  'Thermodynamics',
  'Analyse',
  'Algèbre',
  'Probabilités',
  'Microéconomie',
  'Comptabilité',
  'Marketing',
  'Anatomie',
  'Physiologie',
  'English B2',
  'Français',
] as const;

export const TECH_STACKS = [
  'React',
  'React Native',
  'Next.js',
  'Node.js',
  'NestJS',
  'Spring Boot',
  'Angular',
  'Flutter',
  'Django',
  'Laravel',
  '.NET',
  'Python',
  'TensorFlow',
  'PyTorch',
  'Docker',
  'Kubernetes',
  'AWS',
  'Azure',
  'Power BI',
  'SAP',
  'Embedded C',
  'IoT',
  'Odoo',
] as const;

export const PFE_FIELDS = [
  'software',
  'data_ai',
  'networks_security',
  'embedded_iot',
  'business_finance',
  'marketing',
  'industrial',
  'health',
] as const;
