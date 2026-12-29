const BENGALI_CHAR_REGEX = /[\u0980-\u09FF]/;

const BANGLA_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

/** Normalize decomposed nukta characters (য+় -> য়, ড+় -> ড়, ঢ+় -> ঢ়). */
function normalizeBengali(text: string): string {
  return text
    .normalize('NFC')
    .replace(/\u09AF\u09BC/g, 'য়')
    .replace(/\u09A1\u09BC/g, 'ড়')
    .replace(/\u09A2\u09BC/g, 'ঢ়')
    .replace(/\u09F0/g, 'র')
    .replace(/\u09F1/g, 'ব');
}

export function containsBengali(text?: string | null): boolean {
  if (!text) return false;
  return BENGALI_CHAR_REGEX.test(text);
}

export function transliterateBanglaDigits(text: string): string {
  return text.replace(/[০-৯]/g, (d) => BANGLA_DIGITS[d] ?? d);
}

/**
 * Curated dictionary of common Bangladeshi titles, given names, and surnames
 * so converted English names read naturally and formally.
 */
const WORD_DICTIONARY: Record<string, string> = {
  // Titles & prefixes
  'মো': 'Md.',
  'মো.': 'Md.',
  'মোঃ': 'Md.',
  'মো:': 'Md.',
  'মু': 'Md.',
  'মু.': 'Md.',
  'মুঃ': 'Md.',
  'মোহা': 'Md.',
  'মোহা.': 'Md.',
  'মোহাম্মদ': 'Mohammad',
  'মুহাম্মদ': 'Muhammad',
  'মুহম্মদ': 'Muhammad',
  'মহা': 'Maha',
  'মোসা': 'Mst.',
  'মোসা.': 'Mst.',
  'মোসাঃ': 'Mst.',
  'মোসাম্মৎ': 'Mst.',
  'মোসাম্মত': 'Mst.',
  'সৈয়দ': 'Syed',
  'সৈয়দা': 'Syeda',
  'শেখ': 'Sheikh',
  'কাজী': 'Kazi',
  'মীর': 'Mir',
  'ডা': 'Dr.',
  'ডা.': 'Dr.',
  'মিস': 'Miss',
  'মিসেস': 'Mrs.',
  'মি': 'Mr.',
  'মি.': 'Mr.',
  'জনাব': 'Mr.',
  'হাজী': 'Haji',
  'মাওলানা': 'Maulana',
  'হাফেজ': 'Hafez',
  'টিএল': 'TL',
  'এসটিএল': 'STL',

  // Common Surnames & Compound parts
  'ইসলাম': 'Islam',
  'আক্তার': 'Akter',
  'আখতার': 'Akhter',
  'খাতুন': 'Khatun',
  'বেগম': 'Begum',
  'সুলতানা': 'Sultana',
  'জাহান': 'Jahan',
  'রহমান': 'Rahman',
  'আহমেদ': 'Ahmed',
  'আহমদ': 'Ahmad',
  'আহম্মেদ': 'Ahmed',
  'হোসেন': 'Hossain',
  'হোসাইন': 'Hossain',
  'হুসাইন': 'Hossain',
  'হাসান': 'Hasan',
  'হাসনা': 'Hasna',
  'হাসনাত': 'Hasnat',
  'উদ্দিন': 'Uddin',
  'উদ্দীন': 'Uddin',
  'আলম': 'Alam',
  'খান': 'Khan',
  'খাঁন': 'Khan',
  'খানম': 'Khanam',
  'মিয়া': 'Mia',
  'মিঞা': 'Mia',
  'চৌধুরী': 'Chowdhury',
  'হাওলাদার': 'Howlader',
  'তালুকদার': 'Talukder',
  'সরকার': 'Sarker',
  'বিশ্বাস': 'Biswas',
  'মন্ডল': 'Mondol',
  'মণ্ডল': 'Mondol',
  'রায়': 'Roy',
  'দাস': 'Das',
  'পাল': 'Pal',
  'সাহা': 'Saha',
  'ঘোষ': 'Ghosh',
  'মজুমদার': 'Majumder',
  'ভুঁইয়া': 'Bhuiyan',
  'ভূঁইয়া': 'Bhuiyan',
  'ভুইয়া': 'Bhuiyan',
  'শিকদার': 'Sikder',
  'মোল্লা': 'Molla',
  'ফকির': 'Fakir',
  'আলী': 'Ali',
  'আলি': 'Ali',
  'করিম': 'Karim',
  'রশিদ': 'Rashid',
  'কবির': 'Kabir',
  'কবীর': 'Kabir',
  'হক': 'Haque',
  'রব': 'Rob',
  'ফারুক': 'Faruk',
  'পাটোয়ারী': 'Patwary',
  'সরদার': 'Sarder',
  'গাজী': 'Gazi',
  'প্রামাণিক': 'Pramanik',
  'বেপারী': 'Bepari',
  'ব্যাপারী': 'Bepari',
  'মুন্সি': 'Munshi',
  'মুন্সী': 'Munshi',
  'খন্দকার': 'Khandaker',
  'তরফদার': 'Tarafder',
  'জোয়ারদার': 'Joarder',
  'দত্ত': 'Dutta',
  'সেন': 'Sen',
  'বসু': 'Basu',
  'দে': 'Dey',
  'নাথ': 'Nath',
  'শীল': 'Shil',
  'শিল': 'Shil',
  'বর্মন': 'Barman',
  'বর্মণ': 'Barman',
  'চক্রবর্তী': 'Chakraborty',
  'ভট্টাচার্য': 'Bhattacharya',
  'মুখার্জি': 'Mukherjee',
  'ব্যানার্জি': 'Banerjee',
  'চ্যাটার্জি': 'Chatterjee',

  // Common Given Names (Male & Female)
  'সায়মা': 'Saima',
  'কায়সার': 'Kaysar',
  'কাওসার': 'Kawsar',
  'কাউসার': 'Kawsar',
  'জিহাদুল': 'Jihadul',
  'জেহাদুল': 'Jihadul',
  'জহিরুল': 'Zahirul',
  'জাহিরুল': 'Zahirul',
  'জহির': 'Zahir',
  'জাহির': 'Zahir',
  'জিহাদ': 'Jihad',
  'জেহাদ': 'Jihad',
  'আব্দুল': 'Abdul',
  'আবদুল': 'Abdul',
  'আব্দুল্লাহ': 'Abdullah',
  'আবদুল্লাহ': 'Abdullah',
  'আবুল': 'Abul',
  'আবু': 'Abu',
  'আবীর': 'Abir',
  'আবির': 'Abir',
  'মাসুদ': 'Masud',
  'রানা': 'Rana',
  'সুমন': 'Sumon',
  'সাকিব': 'Sakib',
  'শাকিব': 'Shakib',
  'তানভীর': 'Tanvir',
  'তানভির': 'Tanvir',
  'তানবীর': 'Tanvir',
  'রাকিব': 'Rakib',
  'রাকিবুল': 'Rakibul',
  'রাফি': 'Rafi',
  'রাফিউল': 'Rafiul',
  'সিয়াম': 'Siam',
  'সিয়াম': 'Siam',
  'নাঈম': 'Naim',
  'নাইম': 'Naim',
  'নাহিদ': 'Nahid',
  'মেহেদী': 'Mehedi',
  'মেহেদি': 'Mehedi',
  'মাহদী': 'Mahdi',
  'মাহদি': 'Mahdi',
  'শরিফ': 'Sharif',
  'শরীফ': 'Sharif',
  'শরিফুল': 'Shariful',
  'আরিফ': 'Arif',
  'আরিফুল': 'Ariful',
  'তারেক': 'Tarek',
  'তারিক': 'Tarik',
  'তারিকুল': 'Tarikul',
  'ইমরান': 'Imran',
  'কামরুল': 'Kamrul',
  'জামাল': 'Jamal',
  'কামাল': 'Kamal',
  'নুরুল': 'Nurul',
  'সাইফুল': 'Saiful',
  'শহীদুল': 'Shahidul',
  'শহিদুল': 'Shahidul',
  'শফিকুল': 'Shafiqul',
  'রফিকুল': 'Rafiqul',
  'আশরাফুল': 'Ashraful',
  'আমিনুল': 'Aminul',
  'আমিন': 'Amin',
  'আল': 'Al',
  'নজরুল': 'Nazrul',
  'মঞ্জুর': 'Manzur',
  'মঞ্জুরুল': 'Manzurul',
  'ফজলুল': 'Fazlul',
  'মাহমুদ': 'Mahmud',
  'মাহমুদুল': 'Mahmudul',
  'মাহফুজ': 'Mahfuz',
  'মাহফুজুর': 'Mahfuzur',
  'মনির': 'Monir',
  'মনিরুল': 'Monirul',
  'রিফাত': 'Rifat',
  'সাব্বির': 'Sabbir',
  'সজীব': 'Sajib',
  'সজিব': 'Sajib',
  'ফাহিম': 'Fahim',
  'সাজিদ': 'Sajid',
  'আশিক': 'Ashik',
  'আশিকুর': 'Ashikur',
  'অনিক': 'Anik',
  'অমিত': 'Amit',
  'সুজন': 'Sujan',
  'জুবায়ের': 'Jubayer',
  'যুবায়ের': 'Jubayer',
  'তৌহিদ': 'Tawhid',
  'তৌহিদুল': 'Tawhidul',
  'হাবিব': 'Habib',
  'হাবিবুর': 'Habibur',
  'নাজমুল': 'Nazmul',
  'রকি': 'Rocky',
  'ইব্রাহিম': 'Ibrahim',
  'ইবরাহীম': 'Ibrahim',
  'তাহসিন': 'Tahsin',
  'মুক্তার': 'Mukter',
  'শমিকুল': 'Shomikul',
  'শ্রমিকুল': 'Shomikul',
  'সোহেল': 'Sohel',
  'জুয়েল': 'Jewel',
  'রাসেল': 'Rasel',
  'বাপ্পী': 'Bappi',
  'শাওন': 'Shaon',
  'ইমন': 'Emon',
  'রুবেল': 'Rubel',
  'বাবু': 'Babu',
  'রনি': 'Roni',
  'জনি': 'Joni',
  'টনি': 'Toni',
  'রিপন': 'Ripon',
  'লিটন': 'Liton',
  'মিলন': 'Milon',
  'স্বপন': 'Swapon',
  'তপন': 'Tapon',
  'সাগর': 'Sagor',
  'আকাশ': 'Akash',
  'হৃদয়': 'Hridoy',
  'সজল': 'Sajal',
  'শুভ': 'Shuvo',
  'নিলয়': 'Niloy',
  'পলাশ': 'Polash',
  'বিপ্লব': 'Biplob',
  'সালাউদ্দিন': 'Salauddin',
  'সালাহউদ্দিন': 'Salahuddin',
  'মাইনউদ্দিন': 'Mainuddin',
  'জিয়াউদ্দিন': 'Ziauddin',
  'বোরহান': 'Borhan',
  'বেলাল': 'Belal',
  'হেলাল': 'Helal',
  'জালাল': 'Jalal',
  'মিজান': 'Mizan',
  'মিজানুর': 'Mizanur',
  'হামিদ': 'Hamid',
  'লতিফ': 'Latif',
  'আজিজ': 'Aziz',
  'আজিজুল': 'Azizul',
  'মজিদ': 'Majid',
  'মজিব': 'Mujib',
  'মুজিব': 'Mujib',
  'হান্নান': 'Hannan',
  'মান্নান': 'Mannan',
  'জব্বার': 'Jabbar',
  'সাত্তার': 'Sattar',
  'গফফার': 'Gaffar',
  'সালাম': 'Salam',
  'জাহিদ': 'Zahid',
  'জাহিদুল': 'Zahidul',
  'শাহিন': 'Shahin',
  'শাহীন': 'Shahin',
  'তুহিন': 'Tuhin',
  'ইসমাইল': 'Ismail',
  'ইউসুফ': 'Yusuf',
  'ইউনুস': 'Yunus',
  'মুসা': 'Musa',
  'হারুন': 'Harun',
  'সেলিম': 'Selim',
  'হালিম': 'Halim',
  'আলিম': 'Alim',
  'জলিল': 'Jalil',
  'খলিল': 'Khalil',
  'নাসির': 'Nasir',
  'বশির': 'Bashir',
  'মুনির': 'Munir',
  'জাকির': 'Zakir',
  'শাকিল': 'Shakil',
  'আকিব': 'Akib',
  'নাকিব': 'Nakib',
  'ফয়সাল': 'Foysal',
  'তানজিম': 'Tanjim',
  'নাফিস': 'Nafis',
  'রাইসুল': 'Raisul',
  'মইনুল': 'Moinul',
  'আতিক': 'Atik',
  'আতিকুর': 'Atikur',
  'মোস্তফা': 'Mostafa',
  'মুস্তাফা': 'Mustafa',
  'মোশাররফ': 'Mosharraf',
  'মোবারক': 'Mobarak',
  'মকবুল': 'Makbul',
  'মাসুম': 'Masum',
  'হুমায়ুন': 'Humayun',
  'ফিরোজ': 'Firoz',
  'আলতাফ': 'Altaf',
  'আকবর': 'Akbar',
  'আনোয়ার': 'Anwar',
  'দেলোয়ার': 'Delwar',
  'মনোয়ার': 'Manwar',
  'সারোয়ার': 'Sarwar',
  'মাহবুব': 'Mahbub',
  'মাহাবুব': 'Mahabub',
  'রেজা': 'Reza',
  'রেজাউল': 'Rezaul',
  'সিরাজ': 'Siraj',
  'সিরাজুল': 'Sirajul',
  'মাজেদ': 'Majed',
  'ওয়াহিদ': 'Wahid',
  'জাহাঙ্গীর': 'Jahangir',
  'আলমগীর': 'Alamgir',
  'শাহরিয়ার': 'Shahriar',
  'আবরার': 'Abrar',
  'ফারদিন': 'Fardin',
  'ইশতিয়াক': 'Ishtiaq',
  'মুশফিক': 'Mushfiq',
  'তামিম': 'Tamim',
  'লিমন': 'Limon',
  'নোমান': 'Noman',
  'শফিকুর': 'Shafiqur',
  'রফিকুর': 'Rafiqur',
  'তৌফিক': 'Tawfiq',
  'সাদিক': 'Sadik',
  'সিদ্দিক': 'Siddique',
  'মশিউর': 'Moshiur',
  'আবিদ': 'Abid',
  'জাবিদ': 'Jabid',
  'লুৎফর': 'Lutfar',
  'খায়রুল': 'Khairul',
  'তাইজুল': 'Taijul',
  'নাহিয়ান': 'Nahian',
  'সাজ্জাদ': 'Sajjad',
  'সালমান': 'Salman',
  'সামি': 'Sami',
  'সামী': 'Sami',
  'শামীম': 'Shamim',
  'শামসুল': 'Shamsul',
  'শাহেদ': 'Shahed',
  'শহীদ': 'Shahid',
  'শিহাব': 'Shihab',
  'শোয়েব': 'Shoaib',
  'সোলায়মান': 'Solaiman',
  'ইয়াসিন': 'Yasin',
  'আরাফাত': 'Arafat',
  'আরমান': 'Arman',
  'আশফাক': 'Ashfaq',
  'আশরাফ': 'Ashraf',
  'আহসান': 'Ahsan',
  'বদরুল': 'Badrul',
  'বায়েজিদ': 'Bayezid',
  'ওবায়দুল': 'Obaidul',
  'ওমর': 'Omar',
  'ওসমান': 'Osman',
  'পারভেজ': 'Parvez',
  'রাইহান': 'Raihan',
  'রায়হান': 'Rayhan',
  'রাশেদ': 'Rashed',
  'রাশেদুল': 'Rashedul',
  'রোকন': 'Rokon',
  'সাদ': 'Saad',
  'সাদমান': 'Sadman',
  'সিফাত': 'Sifat',
  'সোহান': 'Sohan',
  'তাহমিদ': 'Tahmid',
  'তাওসিফ': 'Tawsif',
  'রিয়াদ': 'Riyad',
  'রিয়াজ': 'Riaz',
  'রিজভী': 'Rizvi',
  'আসাদ': 'Asad',
  'আসাদুল': 'Asadul',
  'আসাদুজ্জামান': 'Asaduzzaman',
  'কামরুজ্জামান': 'Kamruzzaman',
  'মনিরুজ্জামান': 'Moniruzzaman',
  'নুরুজ্জামান': 'Nuruzzaman',
  'সাইদুল': 'Saidul',
  'জুনায়েদ': 'Junaid',
  'জয়নাল': 'Joynal',
  'জাকারিয়া': 'Zakaria',
  'জাবের': 'Jaber',
  'হিমেল': 'Himel',
  'ইরফান': 'Irfan',
  'ইফতেখার': 'Iftekhar',
  'এহসান': 'Ehsan',
  'নাবিল': 'Nabil',
  'নাদিম': 'Nadim',
  'পিয়াল': 'Piyal',
  'প্রান্ত': 'Pranto',
  'রাফসান': 'Rafsan',
  'রিদওয়ান': 'Ridwan',
  'রেদওয়ান': 'Redwan',
  'সৌরভ': 'Sourav',
  'তুষার': 'Tushar',
  'মাহিন': 'Mahin',
  'রাহুল': 'Rahul',
  'উত্তম': 'Uttam',
  'গৌতম': 'Gautam',
  'বিকাশ': 'Bikash',
  'সঞ্জয়': 'Sanjay',
  'বিজয়': 'Bijoy',
  'অজয়': 'Ajoy',
  'সুদীপ': 'Sudip',
  'প্রদীপ': 'Pradip',
  'সন্দীপ': 'Sandip',
  'রাজীব': 'Rajib',
  'রাজু': 'Raju',
  'সুব্রত': 'Subrata',
  'সুজিত': 'Sujit',
  'সুনীল': 'Sunil',
  'সুরেশ': 'Suresh',
  'তরুণ': 'Tarun',
  'তন্ময়': 'Tanmoy',
  'উদয়': 'Uday',
  'অপূর্ব': 'Apurba',
  'দীপ্ত': 'Dipta',
  'কৌশিক': 'Koushik',

  // Female Names
  'সাদিয়া': 'Sadia',
  'নুসরাত': 'Nusrat',
  'ফারহানা': 'Farhana',
  'মারিয়া': 'Maria',
  'ফাতেমা': 'Fatema',
  'আয়েশা': 'Ayesha',
  'আয়শা': 'Aysha',
  'জান্নাত': 'Jannat',
  'জান্নাতুল': 'Jannatul',
  'মিম': 'Mim',
  'নাজমা': 'Nazma',
  'রোকসানা': 'Roksana',
  'শারমিন': 'Sharmin',
  'তানজিলা': 'Tanjila',
  'রুবিনা': 'Rubina',
  'লাবণী': 'Laboni',
  'লাবনী': 'Laboni',
  'সুমাইয়া': 'Sumaiya',
  'তাসনিম': 'Tasnim',
  'তাসনিয়া': 'Tasnia',
  'তাসফিহা': 'Tasfiha',
  'তাশফিয়া': 'Tashfia',
  'তাসমিয়া': 'Tasmia',
  'তাসলিমা': 'Taslima',
  'সোনিয়া': 'Sonia',
  'শায়লা': 'Shayla',
  'জেরিন': 'Zerin',
  'জারিন': 'Zarin',
  'জারীন': 'Zarin',
  'সুমি': 'Sumi',
  'নিপা': 'Nipa',
  'আফসানা': 'Afsana',
  'লুবনা': 'Lubna',
  'তন্বী': 'Tanvi',
  'তৃষা': 'Trisha',
  'মৌ': 'Mou',
  'মৌসুমী': 'Mousumi',
  'প্রিয়া': 'Priya',
  'রিতা': 'Rita',
  'পূজা': 'Puja',
  'দীপা': 'Dipa',
  'বৃষ্টি': 'Brishti',
  'নদী': 'Nodi',
  'মেহজাবিন': 'Mehjabin',
  'নুহা': 'Nuha',
  'রোদেলা': 'Rodela',
  'মিতু': 'Mitu',
  'ঋতু': 'Ritu',
  'হাফিজা': 'Hafiza',
  'খাদিজা': 'Khadija',
  'লামিয়া': 'Lamiya',
  'সানজিদা': 'Sanjida',
  'দোলনা': 'Dolna',
  'রিয়া': 'Riya',
  'সেতু': 'Setu',
  'মনি': 'Moni',
  'আলো': 'Alo',
  'ইশরাত': 'Ishrat',
  'মাহজাবিন': 'Mahjabin',
  'শিমু': 'Shimu',
  'রুমা': 'Ruma',
  'লিমা': 'Lima',
  'সীমা': 'Sima',
  'পাখি': 'Pakhi',
  'কণা': 'Kona',
  'তানিয়া': 'Tania',
  'সোমা': 'Soma',
  'সুস্মিতা': 'Susmita',
  'আনিকা': 'Anika',
  'অর্পিতা': 'Arpita',
  'সুরাইয়া': 'Suraiya',
  'সাবিনা': 'Sabina',
  'রেহানা': 'Rehana',
  'নাসরিন': 'Nasrin',
  'ইয়াসমিন': 'Yasmin',
  'পারভীন': 'Parvin',
  'পারভিন': 'Parvin',
  'শিরিন': 'Shirin',
  'সুমনা': 'Sumona',
  'সুরভী': 'Surovi',
  'স্বর্ণা': 'Swarna',
  'তাবাসসুম': 'Tabassum',
  'তাহমিনা': 'Tahmina',
  'তাহেরা': 'Tahera',
  'তানজিমা': 'Tanjima',
  'তানজিনা': 'Tanjina',
  'তানিশা': 'Tanisha',
  'তিশা': 'Tisha',
  'তুলি': 'Tuli',
  'উম্মে': 'Umme',
  'নাহার': 'Nahar',
  'নুরুন': 'Nurun',
  'কামরুন্নাহার': 'Kamrunnahar',
  'লুৎফুন্নাহার': 'Lutfunnahar',
  'আফরিন': 'Afrin',
  'নওরীন': 'Nowrin',
  'মেহরিন': 'Mehrin',
  'সামিরা': 'Samira',
  'হুমায়রা': 'Humayra',
  'নুসাইবা': 'Nusaiba',
  'রাইসা': 'Raisa',
  'মাইশা': 'Maisha',
  'আরিফা': 'Arifa',
  'শাকিলা': 'Shakila',
  'আসমা': 'Asma',
  'নাজিফা': 'Nazifa',
  'নাদিয়া': 'Nadia',
  'রেশমা': 'Reshma',
  'ফারিহা': 'Fariha',
  'ফাহমিদা': 'Fahmida',
  'ফরিদা': 'Farida',
  'হাবিবা': 'Habiba',
  'মাহবুবা': 'Mahbuba',
  'মাহমুদা': 'Mahmuda',
  'মারজিয়া': 'Marzia',
  'মারুফা': 'Marufa',
  'মেহনাজ': 'Mehnaz',
  'মুমতাহিনা': 'Mumtahina',
  'মুনতাহা': 'Muntaha',
  'নাইমা': 'Naima',
  'নাফিসা': 'Nafisa',
  'নাজিয়া': 'Nazia',
  'নাসিমা': 'Nasima',
  'নীলিমা': 'Nilima',
  'রাফিয়া': 'Rafia',
  'রাহিমা': 'Rahima',
  'রাজিয়া': 'Razia',
  'রোকেয়া': 'Rokeya',
  'রুকাইয়া': 'Rukaiya',
  'রুমানা': 'Rumana',
  'সাফা': 'Safa',
  'সাফিয়া': 'Safia',
  'শাহানা': 'Shahana',
  'শাহনাজ': 'Shahnaz',
  'শামিমা': 'Shamima',
  'শান্তা': 'Shanta',
  'শিখা': 'Shikha',
  'সিদরাতুল': 'Sidratul',
  'মুনিরা': 'Munira',
  'জাকিয়া': 'Zakia',
  'রাবেয়া': 'Rabeya',
  'সালমা': 'Salma',
  'হালিমা': 'Halima',
  'আমিনা': 'Amina',
  'আমেনা': 'Amena',
  'রহিমা': 'Rahima',
  'করিমা': 'Karima',
  'জরিনা': 'Jorina',
  'আলেয়া': 'Aleya',
  'মালেকা': 'Maleka',
  'মনোয়ারা': 'Monowara',
  'আনোয়ারা': 'Anowara',
  'মাজেদা': 'Majeda',
  'সাজেদা': 'Sajeda',
  'খালেদা': 'Khaleda',
  'বর্ষা': 'Borsha',
  'বৈশাখী': 'Boishakhi',
  'পূর্ণিমা': 'Purnima',
  'অনন্যা': 'Ananya',
  'মিথিলা': 'Mithila',
  'মেঘলা': 'Meghla',
  'নীলা': 'Nila',
  'শিলা': 'Shila',
  'ডলি': 'Doli',
  'পলি': 'Poli',
  'মলি': 'Moli',
  'সাথী': 'Sathi',
  'নিশাত': 'Nishat',
  'মাহি': 'Mahi',
  'বুশরা': 'Bushra',
  'দিলরুবা': 'Dilruba',
  'কুলসুম': 'Kulsum',
  'লায়লা': 'Layla',
  'শবনম': 'Shabnam',
  'মমতা': 'Momota',
  'তিথি': 'Tithi',
  'নিশি': 'Nishi',
  'ছায়া': 'Chhaya',
  'মায়া': 'Maya',
  'মুক্তা': 'Mukta',
  'রত্না': 'Ratna',
  'স্বপ্না': 'Swapna',
  'সঙ্গীতা': 'Sangeeta',
  'সংগীতা': 'Sangeeta',
  'প্রিয়াঙ্কা': 'Priyanka',
  'অন্তরা': 'Antora',
  'ঐশী': 'Oishi',
  'সিনথিয়া': 'Sinthiya',
};

const INDEPENDENT_VOWELS: Record<string, string> = {
  'অ': 'O',
  'আ': 'A',
  'ই': 'I',
  'ঈ': 'I',
  'উ': 'U',
  'ঊ': 'U',
  'ঋ': 'Ri',
  'এ': 'E',
  'ঐ': 'Oi',
  'ও': 'O',
  'ঔ': 'Ou',
};

const VOWEL_SIGNS: Record<string, string> = {
  'া': 'a',
  'ি': 'i',
  'ী': 'i',
  'ু': 'u',
  'ূ': 'u',
  'ৃ': 'ri',
  'ে': 'e',
  'ৈ': 'oi',
  'ো': 'o',
  'ৌ': 'ou',
};

const CONSONANTS: Record<string, string> = {
  'ক': 'k',
  'খ': 'kh',
  'গ': 'g',
  'ঘ': 'gh',
  'ঙ': 'ng',
  'চ': 'ch',
  'ছ': 'chh',
  'জ': 'j',
  'ঝ': 'jh',
  'ঞ': 'n',
  'ট': 't',
  'ঠ': 'th',
  'ড': 'd',
  'ঢ': 'dh',
  'ণ': 'n',
  'ত': 't',
  'থ': 'th',
  'দ': 'd',
  'ধ': 'dh',
  'ন': 'n',
  'প': 'p',
  'ফ': 'f',
  'ব': 'b',
  'ভ': 'bh',
  'ম': 'm',
  'য': 'j',
  'র': 'r',
  'ল': 'l',
  'শ': 'sh',
  'ষ': 'sh',
  'স': 's',
  'হ': 'h',
  'ড়': 'r',
  'ঢ়': 'rh',
  'য়': 'y',
  'ৎ': 't',
  'ং': 'ng',
  'ঃ': 'h',
  'ঁ': '',
};

const HASANTA = '্';

function isConsonant(ch: string): boolean {
  return ch in CONSONANTS && ch !== 'ং' && ch !== 'ঃ' && ch !== 'ঁ' && ch !== 'ৎ';
}

/** Phonetic Bengali word transliterator fallback for any word not in WORD_DICTIONARY. */
function phoneticTransliterateWord(word: string): string {
  const chars = Array.from(word);
  let out = '';

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const next = chars[i + 1];

    if (ch in BANGLA_DIGITS) {
      out += BANGLA_DIGITS[ch];
      continue;
    }

    if (ch in INDEPENDENT_VOWELS) {
      out += INDEPENDENT_VOWELS[ch].toLowerCase();
      continue;
    }

    if (ch in VOWEL_SIGNS) {
      out += VOWEL_SIGNS[ch];
      continue;
    }

    if (ch === HASANTA) {
      continue;
    }

    if (ch === 'য়' || ch === 'য' || ch === 'র' || ch === 'ল' || ch === 'ব' || isConsonant(ch)) {
      const prev = chars[i - 1];
      // Handle য-ফলা (ya-phala)
      if (prev === HASANTA && ch === 'য') {
        if (next && next in VOWEL_SIGNS) {
          out += 'y';
        } else {
          out += 'ya';
        }
        continue;
      }
      // Handle ব-ফলা (ba-phala) after consonant
      if (prev === HASANTA && ch === 'ব' && i === 2) {
        out += 'w';
        continue;
      }

      const sound = CONSONANTS[ch] ?? '';
      out += sound;

      // Determine whether inherent vowel 'a' should follow this consonant
      const isFinal = i === chars.length - 1;
      const followedByHasanta = next === HASANTA;
      const followedByVowelSign = !!next && next in VOWEL_SIGNS;
      const followedBySpecial = !next || next === 'ং' || next === 'ঃ' || next === 'ঁ' || next === 'ৎ';
      const followedByPunctuation = !!next && !BENGALI_CHAR_REGEX.test(next);

      if (!followedByHasanta && !followedByVowelSign && !isFinal && !followedBySpecial && !followedByPunctuation) {
        // Insert inherent 'a' only when next char is another consonant or independent vowel
        if (isConsonant(next) || next in INDEPENDENT_VOWELS) {
          // Avoid double 'a' if previous was already a vowel sign; simple phonetic balance
          out += 'a';
        }
      }
      continue;
    }

    if (ch in CONSONANTS) {
      out += CONSONANTS[ch];
      continue;
    }

    if (ch === '।') {
      out += '.';
      continue;
    }

    out += ch;
  }

  return out;
}

function toTitleCaseToken(token: string): string {
  if (!token) return token;
  if (token === 'Md.' || token === 'Mst.' || token === 'Dr.' || token === 'Mr.' || token === 'Mrs.' || token === 'TL' || token === 'STL') {
    return token;
  }
  return token.charAt(0).toUpperCase() + token.slice(1);
}

/**
 * Converts a Bengali staff name into a clean, natural, Title-Cased English name.
 * Leaves already-English names untouched (only normalizing extra whitespace).
 */
export function toEnglishName(rawName: string): string {
  if (!rawName) return '';
  const trimmed = rawName.trim().replace(/\s+/g, ' ');
  if (!containsBengali(trimmed)) {
    return trimmed;
  }

  const normalized = normalizeBengali(trimmed);
  const tokens = normalized.split(' ');

  const converted = tokens.map((token) => {
    if (!containsBengali(token)) return token;

    // Exact match with punctuation (like "মো." or "মোঃ")
    if (WORD_DICTIONARY[token]) {
      return WORD_DICTIONARY[token];
    }

    // Separate leading/trailing punctuation such as (), ., -, ,
    const match = token.match(/^([^\u0980-\u09FF]*)([\u0980-\u09FF]+(?:[.:ঃ])?)([^\u0980-\u09FF]*)$/);
    if (match) {
      const [, prefix, core, suffix] = match;
      const coreNoPunct = core.replace(/[.:ঃ]+$/, '');

      if (WORD_DICTIONARY[core]) {
        return `${prefix}${WORD_DICTIONARY[core]}${suffix}`;
      }
      if (WORD_DICTIONARY[coreNoPunct]) {
        const trailingPunct = core.slice(coreNoPunct.length).replace(/ঃ/g, '.');
        // Avoid duplicating dot on abbreviations like "Md."
        const dictVal = WORD_DICTIONARY[coreNoPunct];
        const finalCore = dictVal.endsWith('.') && trailingPunct === '.' ? dictVal : `${dictVal}${trailingPunct}`;
        return `${prefix}${finalCore}${suffix}`;
      }

      const translit = phoneticTransliterateWord(core);
      return `${prefix}${toTitleCaseToken(translit)}${suffix}`;
    }

    // Mixed token fallback: replace each contiguous Bengali run
    return token.replace(/[\u0980-\u09FF]+/g, (segment) => {
      if (WORD_DICTIONARY[segment]) return WORD_DICTIONARY[segment];
      return toTitleCaseToken(phoneticTransliterateWord(segment));
    });
  });

  return converted.join(' ').replace(/\s+/g, ' ').trim();
}
