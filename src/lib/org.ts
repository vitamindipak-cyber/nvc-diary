export type RoleCode = 'o' | 'b' | 'd' | 'c';

export interface DivisionDef {
  name: string;
  branches: string[];
}

export const ORG: DivisionDef[] = [
  {
    name: 'प्रशासन तथा सूचना सङ्कलन महाशाखा',
    branches: [
      'प्रशासन, योजना तथा अनुगमन शाखा',
      'सूचना सङ्कलन तथा उजुरी व्यवस्थापन शाखा',
      'आर्थिक प्रशासन शाखा',
      'उजुरी छानविन तथा अन्वेषण शाखा',
      'कानूनी राय तथा परामर्श शाखा',
      'सम्पत्ति विवरण तथा आय अनुगमन शाखा',
      'निर्णय कार्यान्वयन तथा अभिलेख व्यवस्थापन शाखा',
    ],
  },
  {
    name: 'प्राविधिक परीक्षण तथा अनुगमन महाशाखा',
    branches: [
      'प्राविधिक परीक्षण शाखा',
      'प्राविधिक छानविन तथा अनुगमन शाखा',
      'प्रयोगशाला परीक्षण शाखा',
      'प्राविधिक परीक्षण तालिम तथा क्षमता विकास शाखा',
      'सूचना प्रविधि शाखा',
    ],
  },
  {
    name: 'प्रहरी महाशाखा',
    branches: ['प्रहरी शाखा'],
  },
];

export const ROLE_LABELS: Record<RoleCode, string> = {
  o: 'अधिकृत',
  b: 'शाखा प्रमुख',
  d: 'महाशाखा प्रमुख',
  c: 'केन्द्र प्रमुख',
};

export interface TaskConfig {
  id: string;
  title: string;
  color: string;
  mode: 'list' | 'count' | 'submenu';
  itemLabel?: string;
  countLabel?: string;
}

export const DAILY_TASKS: TaskConfig[] = [
  {
    id: 'monitor',
    title: 'कार्यालय अनुगमन',
    color: '#2554c7',
    mode: 'list',
    itemLabel: 'कार्यालयको नाम',
  },
  {
    id: 'inquiry',
    title: 'उजुरी छानबिन',
    color: '#0b8a5b',
    mode: 'submenu',
  },
  {
    id: 'report',
    title: 'प्रतिवेदन लेखन',
    color: '#5f43b8',
    mode: 'list',
    itemLabel: 'प्रतिवेदनको विषय',
  },
  {
    id: 'meeting',
    title: 'बैठक तयारी',
    color: '#a82a72',
    mode: 'list',
    itemLabel: 'बैठकको विषय',
  },
  {
    id: 'letter',
    title: 'पत्राचार',
    color: '#cc6c00',
    mode: 'count',
    countLabel: 'पत्राचार संख्या',
  },
  {
    id: 'tech',
    title: 'प्राविधिक परीक्षण',
    color: '#107087',
    mode: 'list',
    itemLabel: 'कामको विवरण',
  },
  {
    id: 'asset',
    title: 'सम्पत्ति विवरण सम्बन्धी',
    color: '#c26700',
    mode: 'list',
    itemLabel: 'कामको विवरण',
  },
  {
    id: 'other',
    title: 'अन्य कार्य',
    color: '#a82a72',
    mode: 'list',
    itemLabel: 'कामको विवरण',
  },
];

export const INQUIRY_SUBTASKS: TaskConfig[] = [
  { id: 'inq_reg', title: 'उजुरी दर्ता र इन्ट्री', color: '#2554c7', mode: 'count', countLabel: 'सम्पादित कार्य संख्या' },
  { id: 'inq_min', title: 'बैठकको माइन्युट तयारी', color: '#5f43b8', mode: 'count', countLabel: 'सम्पादित कार्य संख्या' },
  { id: 'inq_com', title: 'उजुरी समिति बैठक', color: '#0b8a5b', mode: 'count', countLabel: 'सम्पादित कार्य संख्या' },
  { id: 'inq_let', title: 'पत्राचार र जवाफ माग', color: '#cc6c00', mode: 'count', countLabel: 'सम्पादित कार्य संख्या' },
  { id: 'inq_note', title: 'टीप्पणी पेश', color: '#a82a72', mode: 'count', countLabel: 'सम्पादित कार्य संख्या' },
  { id: 'inq_dec', title: 'निर्णय कार्यान्वयन पत्र', color: '#107087', mode: 'count', countLabel: 'सम्पादित कार्य संख्या' },
  { id: 'inq_info', title: 'कार्यान्वयन जानकारी माग', color: '#2554c7', mode: 'count', countLabel: 'सम्पादित कार्य संख्या' },
  { id: 'inq_oth', title: 'अन्य', color: '#475569', mode: 'count', countLabel: 'सम्पादित कार्य संख्या' },
];

export const CHART_COLORS = ['#2554c7', '#0b8a5b', '#cc6c00', '#5f43b8', '#a82a72', '#107087'];

/** Compute deterministic ASCII hex hash (FNV-1a 32-bit) for safe Firestore IDs. */
export function shortHash(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function buildActorId(
  ownerUid: string,
  role: RoleCode,
  divisionIndex: number,
  branchIndex: number,
  officerName: string
): string {
  const scope = shortHash(ownerUid);
  if (role === 'c') return `c_${scope}`;
  if (role === 'd') return `d${divisionIndex}_${scope}`;
  if (role === 'b') return `b${divisionIndex}_${branchIndex}_${scope}`;
  const cleanName = officerName.trim().replace(/\s+/g, ' ').toLowerCase();
  return `o${divisionIndex}_${branchIndex}_${shortHash(cleanName)}_${scope}`;
}

export function buildActorDisplayName(
  role: RoleCode,
  divisionIndex: number,
  branchIndex: number,
  officerName: string
): string {
  if (role === 'c') return 'केन्द्र प्रमुख';
  const division = ORG[divisionIndex];
  if (role === 'd') return `महाशाखा प्रमुख, ${division?.name ?? ''}`;
  const branch = division?.branches[branchIndex] ?? '';
  if (role === 'b') return `शाखा प्रमुख, ${branch}`;
  const trimmed = officerName.trim().replace(/\s+/g, ' ');
  return `${trimmed} (अधिकृत), ${branch}`;
}

export function buildWorkEntryId(actorId: string, day: string, task: string): string {
  const dayCompact = day.replace(/-/g, '');
  return `w_${shortHash(actorId)}_${dayCompact}_${shortHash(task)}`;
}

export function buildComplaintLogId(actorId: string, day: string): string {
  const dayCompact = day.replace(/-/g, '');
  const rand = Math.random().toString(36).slice(2, 8);
  return `cl_${shortHash(actorId)}_${dayCompact}_${Date.now().toString(36)}_${rand}`;
}
