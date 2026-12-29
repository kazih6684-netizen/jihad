export type PaymentMethod = 'bKash' | 'Nagad' | 'Rocket' | 'Upay';

export type StaffCategory = 
  | 'Senior Team Leader' 
  | 'Team Leader' 
  | 'Counselor' 
  | 'Senior Counselor' 
  | 'Teacher' 
  | 'Team Trainer';

export interface StaffMember {
  id: string;
  name: string;
  category: StaffCategory;
  method: PaymentMethod;
  number: string;
  photoUrl?: string;
  createdAt: any;
  createdBy: string;
  order?: number;
}

export interface AvatarItem {
  url: string;
  gender: 'boy' | 'girl';
  label: string;
  bgColor: string;
  fgColor: string;
}

/**
 * Generates ONE clean, uniform, classic default profile avatar SVG
 * (exact same silhouette shape for everyone) with a distinct background color.
 */
function buildDefaultProfileSvgDataUri(
  id: string,
  colorStart: string,
  colorEnd: string
): string {
  const safeId = `dp_${id}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" role="img">
    <defs>
      <linearGradient id="${safeId}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${colorStart}"/>
        <stop offset="100%" stop-color="${colorEnd}"/>
      </linearGradient>
    </defs>
    <rect width="100" height="100" fill="url(#${safeId})"/>
    <circle cx="50" cy="36" r="15.5" fill="#ffffff" fill-opacity="0.95"/>
    <path d="M19 88c0-15.5 13.8-26.5 31-26.5s31 11 31 26.5c0 4-2 8-4.5 12H23.5C21 96 19 92 19 88z" fill="#ffffff" fill-opacity="0.95"/>
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

export const PROFILE_COLOR_PALETTES: Array<{ label: string; start: string; end: string }> = [
  { label: 'Oxford Navy', start: '#0F294A', end: '#1F4B7A' },
  { label: 'Royal Emerald', start: '#135D4B', end: '#1E8269' },
  { label: 'Deep Burgundy', start: '#6E243C', end: '#933655' },
  { label: 'Slate Indigo', start: '#2F3E7A', end: '#4B5FA6' },
  { label: 'Deep Teal', start: '#145866', end: '#217E90' },
  { label: 'Antique Bronze', start: '#8C5220', end: '#B47135' },
  { label: 'Royal Plum', start: '#542E6B', end: '#794696' },
  { label: 'Graphite Slate', start: '#2E3B4A', end: '#4A5D73' },
  { label: 'Forest Sage', start: '#355936', end: '#4F7E50' },
  { label: 'Deep Crimson', start: '#87283F', end: '#B03D58' },
  { label: 'Prussian Blue', start: '#1B4B7A', end: '#2E6DA8' },
  { label: 'Warm Terracotta', start: '#8C3F2D', end: '#B55B44' },
  { label: 'Wine Maroon', start: '#5B2542', end: '#82395F' },
  { label: 'Harbor Cyan', start: '#1D5068', end: '#2E7493' },
  { label: 'Burnished Gold', start: '#8A6421', end: '#B38534' },
  { label: 'Dusty Violet', start: '#473D73', end: '#685AA1' },
  { label: 'Pine Green', start: '#1E5247', end: '#2F7868' },
  { label: 'Rust Brick', start: '#803028', end: '#A8483E' },
  { label: 'Denim Navy', start: '#234263', end: '#39628E' },
  { label: 'Smoky Mauve', start: '#594263', end: '#7B5F87' },
];

export const AVATAR_ITEMS: AvatarItem[] = PROFILE_COLOR_PALETTES.map((p, idx) => ({
  url: buildDefaultProfileSvgDataUri(`c_${idx}`, p.start, p.end),
  gender: idx % 2 === 0 ? 'boy' : 'girl',
  label: p.label,
  bgColor: p.start,
  fgColor: '#ffffff',
}));

export const BOY_AVATARS: AvatarItem[] = AVATAR_ITEMS.slice(0, 10);
export const GIRL_AVATARS: AvatarItem[] = AVATAR_ITEMS.slice(10, 20);

export const AVATAR_PRESETS = AVATAR_ITEMS.map(item => item.url);

// Female name indicators (retained for helper compatibility)
const FEMALE_KEYWORDS = [
  'akter', 'khatun', 'begum', 'sultana', 'jahan', 'farhana', 'sadia', 'nusrat',
  'maria', 'fatema', 'ayesha', 'aysha', 'jannat', 'mim', 'nazma', 'sharmin', 'sumaiya',
  'tasnim', 'tasnia', 'tasfiha', 'sonia', 'shayla', 'zerin', 'sumi', 'nipa', 'mitu',
  'ritu', 'priya', 'pooja', 'hafiza', 'khadija', 'lamiya', 'sanjida', 'tahsin', 'dolna',
  'riya', 'setu', 'moni', 'saima', 'roksana', 'tanjila', 'rubina', 'laboni', 'afsana',
  'lubna', 'tanvi', 'trisha', 'mou', 'rita', 'dipa', 'brishti', 'nodi', 'mehjabin', 'nuha', 'rodela'
];

export function isLikelyFemale(name: string): boolean {
  if (!name) return false;
  const lower = name.toLowerCase();
  return FEMALE_KEYWORDS.some(k => lower.includes(k));
}

export function isLegacyAutoAvatarUrl(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  return (
    trimmed.includes('dicebear.com') ||
    trimmed.startsWith('/avatars/boy_') ||
    trimmed.startsWith('/avatars/girl_') ||
    (trimmed.startsWith('data:image/svg+xml') && !trimmed.includes('id%3D%22dp_'))
  );
}

function simpleHash(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

export function getFormalSilhouetteAvatar(name: string, id?: string, slotIndex?: number): string {
  if (typeof slotIndex === 'number' && slotIndex >= 0) {
    return AVATAR_ITEMS[slotIndex % AVATAR_ITEMS.length].url;
  }
  const key = (id || '') + (name || 'user');
  const index = simpleHash(key) % AVATAR_ITEMS.length;
  return AVATAR_ITEMS[index].url;
}

export function getStaffCartoonAvatar(
  member: { id?: string; name: string; photoUrl?: string },
  slotIndex?: number
): string {
  if (
    member.photoUrl &&
    member.photoUrl.trim() &&
    !isLegacyAutoAvatarUrl(member.photoUrl)
  ) {
    return member.photoUrl;
  }

  return getFormalSilhouetteAvatar(member.name, member.id, slotIndex);
}



export const STAFF_CATEGORIES: StaffCategory[] = [
  'Senior Team Leader',
  'Team Leader',
  'Senior Counselor',
  'Counselor',
  'Teacher',
  'Team Trainer'
];

export const CATEGORY_HIERARCHY_ORDER: Record<StaffCategory, number> = {
  'Senior Team Leader': 1,
  'Team Leader': 2,
  'Senior Counselor': 3,
  'Counselor': 4,
  'Teacher': 5,
  'Team Trainer': 6,
};

export const CATEGORY_TITLE_BN: Record<StaffCategory, { bn: string; short: string; symbol: string }> = {
  'Senior Team Leader': { bn: 'Senior Team Leader (STL)', short: 'STL', symbol: 'STL' },
  'Team Leader': { bn: 'Team Leader (TL)', short: 'TL', symbol: 'TL' },
  'Senior Counselor': { bn: 'Senior Counselor (SC)', short: 'SC', symbol: 'SC' },
  'Counselor': { bn: 'Counselor (CO)', short: 'CO', symbol: 'CO' },
  'Teacher': { bn: 'Teacher (TR)', short: 'TR', symbol: 'TR' },
  'Team Trainer': { bn: 'Team Trainer (TT)', short: 'TT', symbol: 'TT' },
};

export const PAYMENT_METHODS: PaymentMethod[] = ['bKash', 'Nagad', 'Rocket', 'Upay'];

