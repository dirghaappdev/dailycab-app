export interface MaharashtraCityGroup {
  tier: string;
  cities: string[];
}

export const MAHARASHTRA_CITIES: MaharashtraCityGroup[] = [
  {
    tier: 'Tier 1 Cities',
    cities: [
      'Kalyan-Dombivli',
      'Mumbai',
      'Nagpur',
      'Navi Mumbai',
      'Panvel',
      'Pimpri-Chinchwad',
      'Pune',
      'Thane',
      'Vasai-Virar'
    ]
  },
  {
    tier: 'Tier 2 Cities',
    cities: [
      'Ahilyanagar',
      'Akola',
      'Amravati',
      'Bhiwandi',
      'Chandrapur',
      'Chhatrapati Sambhajinagar',
      'Dhule',
      'Ichalkaranji',
      'Jalgaon',
      'Jalna',
      'Kolhapur',
      'Latur',
      'Malegaon',
      'Mira-Bhayandar',
      'Miraj',
      'Nanded',
      'Nashik',
      'Parbhani',
      'Sangli',
      'Satara',
      'Solapur',
      'Ulhasnagar'
    ]
  },
  {
    tier: 'Tier 3 Cities & Towns',
    cities: [
      'Alephata',
      'Alibag',
      'Amalner',
      'Ambajogai',
      'Baramati',
      'Barshi',
      'Beed',
      'Bhandara',
      'Bhusawal',
      'Buldhana',
      'Chakan',
      'Chalisgaon',
      'Chiplun',
      'Daund',
      'Dharashiv',
      'Gondia',
      'Hinganghat',
      'Hingoli',
      'Indapur',
      'Karad',
      'Khamgaon',
      'Kopargaon',
      'Kudal',
      'Lonavala',
      'Manmad',
      'Nandurbar',
      'Narayangaon',
      'Palghar',
      'Pandharpur',
      'Parli',
      'Phaltan',
      'Rahata',
      'Rahuri',
      'Ratnagiri',
      'Sangamner',
      'Sawantwadi',
      'Shirdi',
      'Shirur',
      'Shrirampur',
      'Sindhudurg',
      'Sinnar',
      'Talegaon Dabhade',
      'Udgir',
      'Wardha',
      'Washim',
      'Yavatmal',
      'Yeola'
    ]
  }
];

export const ALL_MAHARASHTRA_CITIES = MAHARASHTRA_CITIES.flatMap((g) => g.cities);
