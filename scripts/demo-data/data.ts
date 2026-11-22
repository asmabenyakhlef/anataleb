/**
 * Raw material for the synthetic dataset. Names are common Tunisian first and last names combined at random;
 * companies and merchants are fictional. No real people, phone numbers or businesses.
 */
import { type City } from '@/data/reference/tunisia';

export const FIRST_NAMES = [
  'Amine',
  'Yassine',
  'Oussema',
  'Aziz',
  'Skander',
  'Hamza',
  'Wassim',
  'Fedi',
  'Firas',
  'Khalil',
  'Mehdi',
  'Ayoub',
  'Rayen',
  'Achref',
  'Iheb',
  'Youssef',
  'Malek',
  'Zied',
  'Bilel',
  'Seif',
  'Nour',
  'Yasmine',
  'Eya',
  'Ons',
  'Mariem',
  'Rania',
  'Salma',
  'Ines',
  'Amira',
  'Chaima',
  'Sarra',
  'Asma',
  'Rahma',
  'Emna',
  'Farah',
  'Hiba',
  'Nesrine',
  'Dorra',
  'Lina',
  'Aya',
];

export const LAST_NAMES = [
  'Ben Salah',
  'Trabelsi',
  'Jebali',
  'Gharbi',
  'Hammami',
  'Bouazizi',
  'Mejri',
  'Ayari',
  'Chaabane',
  'Ben Ali',
  'Khelifi',
  'Dridi',
  'Sassi',
  'Mansouri',
  'Ferchichi',
  'Brahmi',
  'Zouari',
  'Karray',
  'Masmoudi',
  'Ben Amor',
  'Riahi',
  'Tlili',
  'Jlassi',
  'Mzoughi',
  'Ghanmi',
  'Baccouche',
  'Ellouze',
  'Kammoun',
  'Abidi',
  'Saidi',
];

export const AVATAR_COLORS = ['#1E3349', '#526984', '#EFB057', '#3E8E6A', '#C2543F', '#7A5C99', '#2F7A8C'];

/** Popular student routes (both directions are generated). */
export const RIDE_ROUTES: [City, City][] = [
  ['Sousse', 'Tunis'],
  ['Monastir', 'Sousse'],
  ['Monastir', 'Tunis'],
  ['Sfax', 'Tunis'],
  ['Sfax', 'Sousse'],
  ['Sfax', 'Gabès'],
  ['Kairouan', 'Sousse'],
  ['Tunis', 'Bizerte'],
  ['Tunis', 'Nabeul'],
  ['Sousse', 'Mahdia'],
  ['Tunis', 'Béja'],
  ['Gabès', 'Médenine'],
  ['Ariana', 'Manouba'],
];

export const VEHICLES = [
  'Clio 4',
  'Polo 8',
  'Kia Picanto',
  'Peugeot 208',
  'Hyundai i10',
  'Seat Ibiza',
  'Chery Tiggo',
];

export const RIDE_NOTES = [
  'نخرج من الفاك نهار الجمعة بعد آخر سيانس. بلاصتين فارغين.',
  'Going home for the weekend, 2 free seats. Small bags only please.',
  'نروّح للدار، اللي يحب يجي يبعثلي ميساج.',
  'Après les examens, je rentre. Places libres, on partage l’essence si tu veux.',
  'المترو فاتني؟ لا، أنا عندي كرهبة. تعالى معايا.',
  'Leaving early morning, punctual please. Musique au choix 🎶',
];

export const RIDE_REQUEST_NOTES = [
  'شكون ماشي للدار نهار السبت؟ نشارك في الإيسانس.',
  'Need a ride home Friday evening, can chip in for fuel.',
  'Cherche une place pour dimanche soir, retour à la fac.',
];

export const DISHES = [
  { dish: 'Couscous au poulet', ar: 'كسكسي بالدجاج' },
  { dish: 'Lablabi', ar: 'لبلابي' },
  { dish: 'Ojja merguez', ar: 'عجة مرقاز' },
  { dish: 'Makarouna salsa', ar: 'مقرونة صلصة' },
  { dish: 'Kafteji', ar: 'كفتاجي' },
  { dish: 'Chakchouka', ar: 'شكشوكة' },
  { dish: 'Mloukhia', ar: 'ملوخية' },
  { dish: 'Salade méchouia', ar: 'سلاطة مشوية' },
  { dish: 'Brik à l’œuf', ar: 'بريك بالعظم' },
  { dish: 'Tajine tunisien', ar: 'طاجين' },
  { dish: 'Fricassé', ar: 'فريكاسي' },
  { dish: 'Pasta bolognaise', ar: 'مقرونة بولونيز' },
  { dish: 'Rice and vegetables', ar: 'روز بالخضرة' },
  { dish: 'Homemade bread', ar: 'خبز طابونة' },
];

export const FOOD_NOTES = [
  'طيبت برشا وما كملتهاش، تعالى خوذ قبل ما تبرد.',
  'Cooked too much again, come grab a plate. Bring a box!',
  'ماما بعثتلي برشا ماكلة، نقسموها؟',
  'Reste du dîner, encore bon pour ce soir.',
  'زايدة عندي، ما نحبش نرميها.',
];

export const FOOD_REQUEST_NOTES = [
  'شكون عندو ماكلة زايدة الليلة؟ آخر الشهر 😅',
  'End of the month, anyone with extra food near the foyer?',
];

export const HOUSING_NOTES = [
  'بيت في دار مع زوز طلبة، قريبة للفاك. ماء وضوء مقسومين.',
  'Room in a shared house, 10 min walk to campus. Quiet, students only.',
  'Chambre meublée dans une colocation, wifi inclus.',
  'نلوّج على بلاصة في دار قريبة للمترو.',
  'Looking for a colocation for the second semester, clean and calm.',
];

export const STUDY_NOTES = [
  'شكون يقرا معايا الليلة؟ عندنا DS نهار الاثنين.',
  'Looking for a study partner for the exam, library or online.',
  'Révision ensemble à la bibliothèque, on fait les anciens examens.',
];

export const GENERAL_POSTS = [
  {
    title: 'Lost student card near the canteen',
    body: 'Blue holder, if you found it please message me.',
    tag: 'lost_found',
  },
  { title: 'وين نطبع رخيص قريب للفاك؟', body: 'نحب نطبع 80 ورقة للمشروع.', tag: 'question' },
  {
    title: 'Tip: the resto U menu is posted every Sunday night',
    body: 'Check the board at the entrance.',
    tag: 'tip',
  },
  {
    title: 'Club robotique: open day this Thursday',
    body: 'Everyone is welcome, snacks offered.',
    tag: 'event',
  },
  { title: 'Quel prof pour le module réseaux ?', body: 'Je dois choisir mon groupe de TD.', tag: 'question' },
  { title: 'Bus 20 schedule changed', body: 'Last bus now leaves at 19:40, plan accordingly.', tag: 'tip' },
] as const;

export const COMMENTS = [
  'مازالت فما بلاصة؟',
  'Still available?',
  'نحب نجي معاك 🙏',
  'Je suis intéressé, je t’envoie un message.',
  'Merci! ربي يعيشك',
  'What time exactly?',
  'هاني بعثتلك ميساج',
  'Super, see you there.',
  'C’est loin de la station?',
  'نجم نجيب معايا صاحبي؟',
];

export const CHAT_LINES = [
  'عسلامة! مازال العرض؟',
  'Salut, oui toujours dispo.',
  'وقتاش نتلاقاو؟',
  'Après la séance de 14h, ça te va?',
  'Perfect, I’ll be at the main gate.',
  'باهي، نستناك قدام الفاك.',
  'Thanks a lot, really helps this month 🙏',
  'ولا يهمك، صحة ليك.',
  'On révise le chapitre 3 ce soir?',
  'Yes, I’ll share my notes on the group.',
  'شكون عندو الكور متاع الأسبوع اللي فات؟',
  'I have it, sending now.',
];

export const COMPANIES: { name: string; sector: string; city: City; size: 'startup' | 'sme' | 'large' }[] = [
  { name: 'Carthage Soft', sector: 'Software services', city: 'Tunis', size: 'large' },
  { name: 'Sahel Data Labs', sector: 'Data & AI', city: 'Sousse', size: 'startup' },
  { name: 'Medina Cloud', sector: 'Cloud hosting', city: 'Tunis', size: 'sme' },
  { name: 'Jasmin Fintech', sector: 'Fintech', city: 'Ariana', size: 'startup' },
  { name: 'Djerba Digital', sector: 'Web agency', city: 'Djerba', size: 'sme' },
  { name: 'Olivier Systems', sector: 'ERP integration', city: 'Sfax', size: 'sme' },
  { name: 'Hannibal Robotics', sector: 'Robotics', city: 'Sousse', size: 'startup' },
  { name: 'Kerkennah Networks', sector: 'Telecom', city: 'Sfax', size: 'large' },
  { name: 'Atlas Embedded', sector: 'Automotive electronics', city: 'Monastir', size: 'large' },
  { name: 'Phoenix HealthTech', sector: 'Health software', city: 'Tunis', size: 'startup' },
  { name: 'Tabarka Analytics', sector: 'Business intelligence', city: 'Ariana', size: 'sme' },
  { name: 'Kairouan Textile 4.0', sector: 'Industry 4.0', city: 'Kairouan', size: 'sme' },
  { name: 'Byrsa Security', sector: 'Cybersecurity', city: 'Tunis', size: 'sme' },
  { name: 'Ribat Mobile', sector: 'Mobile apps', city: 'Monastir', size: 'startup' },
  { name: 'Zitouna Logistics', sector: 'Logistics tech', city: 'Ben Arous', size: 'large' },
  { name: 'Salammbô Games', sector: 'Video games', city: 'Tunis', size: 'startup' },
  { name: 'Gabès Green Energy', sector: 'Energy', city: 'Gabès', size: 'sme' },
  { name: 'Nabeul Agritech', sector: 'Agritech', city: 'Nabeul', size: 'startup' },
  { name: 'Bizerte Marine Tech', sector: 'Maritime IoT', city: 'Bizerte', size: 'sme' },
  { name: 'El Jem Consulting', sector: 'Management consulting', city: 'Sousse', size: 'sme' },
  { name: 'Hammamet Travel Tech', sector: 'Tourism platforms', city: 'Hammamet', size: 'startup' },
  { name: 'Sfax Precision', sector: 'Mechanical engineering', city: 'Sfax', size: 'large' },
  { name: 'Ariana Pharma IT', sector: 'Pharma systems', city: 'Ariana', size: 'large' },
  { name: 'Mahdia Blue Fintech', sector: 'Payments', city: 'Mahdia', size: 'startup' },
  { name: 'Manouba Media Lab', sector: 'Digital media', city: 'Manouba', size: 'sme' },
  { name: 'Tozeur Solar Systems', sector: 'Solar energy', city: 'Tozeur', size: 'sme' },
  { name: 'Utica Retail Tech', sector: 'Retail software', city: 'Tunis', size: 'large' },
  { name: 'Skanes Smart City', sector: 'Smart city IoT', city: 'Monastir', size: 'startup' },
];

export const PFE_TOPICS: { field: string; title: string; stack: string[] }[] = [
  {
    field: 'software',
    title: 'Student mobility platform with real-time tracking',
    stack: ['React Native', 'Node.js', 'MongoDB'],
  },
  {
    field: 'software',
    title: 'Microservices migration of a legacy billing system',
    stack: ['Spring Boot', 'Docker', 'Kubernetes'],
  },
  { field: 'software', title: 'B2B e-commerce marketplace', stack: ['Next.js', 'NestJS', 'PostgreSQL'] },
  {
    field: 'software',
    title: 'Internal HR portal with workflow engine',
    stack: ['Angular', '.NET', 'SQL Server'],
  },
  { field: 'software', title: 'Cross-platform field-sales application', stack: ['Flutter', 'Firebase'] },
  {
    field: 'data_ai',
    title: 'Arabic/Darija chatbot for customer support',
    stack: ['Python', 'PyTorch', 'FastAPI'],
  },
  {
    field: 'data_ai',
    title: 'Demand forecasting for retail stores',
    stack: ['Python', 'TensorFlow', 'Power BI'],
  },
  {
    field: 'data_ai',
    title: 'Document OCR and data extraction pipeline',
    stack: ['Python', 'Docker', 'AWS'],
  },
  {
    field: 'data_ai',
    title: 'Recommendation engine for an online catalog',
    stack: ['Python', 'Spark', 'MongoDB'],
  },
  {
    field: 'networks_security',
    title: 'SOC dashboard and SIEM rules tuning',
    stack: ['Elastic', 'Python', 'Linux'],
  },
  {
    field: 'networks_security',
    title: 'Zero-trust access for remote employees',
    stack: ['Azure', 'Kubernetes'],
  },
  {
    field: 'networks_security',
    title: '5G network KPI monitoring tool',
    stack: ['Python', 'Grafana', 'InfluxDB'],
  },
  { field: 'embedded_iot', title: 'Battery management system firmware', stack: ['Embedded C', 'RTOS'] },
  { field: 'embedded_iot', title: 'Smart irrigation sensors network', stack: ['IoT', 'LoRaWAN', 'Node.js'] },
  {
    field: 'embedded_iot',
    title: 'Predictive maintenance on production lines',
    stack: ['IoT', 'Python', 'MQTT'],
  },
  { field: 'business_finance', title: 'Financial reporting automation', stack: ['Power BI', 'SAP', 'Excel'] },
  { field: 'business_finance', title: 'ERP rollout for an SME', stack: ['Odoo', 'Python'] },
  {
    field: 'marketing',
    title: 'Digital marketing strategy for a student brand',
    stack: ['Meta Ads', 'Analytics'],
  },
  { field: 'industrial', title: 'Lean manufacturing and OEE improvement', stack: ['Lean', 'Six Sigma'] },
  {
    field: 'health',
    title: 'Electronic health record module for clinics',
    stack: ['React', 'Django', 'PostgreSQL'],
  },
];

/**
 * Phase 0 merchant categories. The base pass still uses them so its random sequence (and every id) stays the
 * same; the money pass (money.ts) replaces merchants, wallets and transactions with the My Money model.
 */
export type MerchantCategory = 'canteen' | 'cafe' | 'print_shop' | 'bookstore' | 'transport' | 'grocery';

export const MERCHANTS: {
  name: string;
  category: MerchantCategory;
  city: City;
  university: string | null;
}[] = [
  { name: 'Restaurant Universitaire Sahloul', category: 'canteen', city: 'Sousse', university: 'US' },
  { name: 'Restaurant Universitaire El Manar', category: 'canteen', city: 'Tunis', university: 'UTM' },
  { name: 'Restaurant Universitaire Monastir', category: 'canteen', city: 'Monastir', university: 'UM' },
  { name: 'Restaurant Universitaire Sfax', category: 'canteen', city: 'Sfax', university: 'USF' },
  { name: 'Café El Wafa', category: 'cafe', city: 'Sousse', university: null },
  { name: 'Café La Fac', category: 'cafe', city: 'Tunis', university: null },
  { name: 'Café Skanes', category: 'cafe', city: 'Monastir', university: null },
  { name: 'Café Soukra', category: 'cafe', city: 'Sfax', university: null },
  { name: 'Copy Center Khezama', category: 'print_shop', city: 'Sousse', university: null },
  { name: 'Imprimerie du Campus', category: 'print_shop', city: 'Tunis', university: null },
  { name: 'Print Express Sfax', category: 'print_shop', city: 'Sfax', university: null },
  { name: 'Librairie Al Kitab', category: 'bookstore', city: 'Tunis', university: null },
  { name: 'Librairie Sahel', category: 'bookstore', city: 'Sousse', university: null },
  { name: 'Métro du Sahel (recharge)', category: 'transport', city: 'Monastir', university: null },
  { name: 'Transtu (recharge)', category: 'transport', city: 'Tunis', university: null },
  { name: 'Station Louage Sousse', category: 'transport', city: 'Sousse', university: null },
  { name: 'Superette Ennour', category: 'grocery', city: 'Sousse', university: null },
  { name: 'Mini Market El Ghazala', category: 'grocery', city: 'Ariana', university: null },
];

/** Payment amount ranges in millimes per category. Resto U ticket is famously 200 millimes. */
export const SPEND_RANGES: Record<MerchantCategory, [number, number]> = {
  canteen: [200, 200],
  cafe: [1200, 3800],
  print_shop: [300, 6000],
  bookstore: [8000, 42000],
  transport: [700, 12000],
  grocery: [2500, 24000],
};
