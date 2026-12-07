import {
  MAHBERE_BRANDING,
  formatDeaconName,
  formatEthiopianDateLocalized,
} from '@mahbere/shared';

export interface DeaconDisplayInfo {
  id: string;
  fullName: string;
  fullNameAm: string | null;
  title?: string | null;
  titleAm?: string | null;
  role?: string | null;
}

export interface ZikrTeraDispatchEventInfo {
  id: string;
  ethiopianYear: number;
  ethiopianMonth: number;
  ethiopianMonthNameAm: string;
  scheduledEthiopianDay: number;
  gregorianIsoDate: string;
}

function displayDeaconName(deacon: DeaconDisplayInfo): string {
  return formatDeaconName(deacon.fullName, deacon.fullNameAm, {
    title: deacon.title,
    titleAm: deacon.titleAm,
    role: deacon.role,
    lang: 'am',
  });
}

function formatEthiopianDateAm(event: ZikrTeraDispatchEventInfo): string {
  const numeric = formatEthiopianDateLocalized(
    {
      year: event.ethiopianYear,
      month: event.ethiopianMonth,
      day: event.scheduledEthiopianDay,
    },
    'am',
  );
  const geez = formatEthiopianDateLocalized(
    {
      year: event.ethiopianYear,
      month: event.ethiopianMonth,
      day: event.scheduledEthiopianDay,
    },
    'am',
    { useGeez: true },
  );
  return `${numeric} (${geez})`;
}

function formatEthiopianSlashDate(event: ZikrTeraDispatchEventInfo): string {
  const day = String(event.scheduledEthiopianDay).padStart(2, '0');
  const month = String(event.ethiopianMonth).padStart(2, '0');
  return `${day}/${month}/${event.ethiopianYear}`;
}

export const AMHARIC_MESSAGES = {
  welcomeLinked: (name: string) =>
    `ሰላም እግዚአብሔር ከእርስዎ ጋር ይሁን ${name}።\n\n` +
    `ወደ ${MAHBERE_BRANDING.fullNameAm} የዲያቆናት አገልግሎት ቦት በደህና መጡ።\n` +
    `መለያዎ ተገናኝቷል እና የጸደቀ ነው።\n\n` +
    `ትዕዛዞችን ለማየት /help ይጫኑ።`,

  welcomePendingOrBlocked:
    `ሰላም እግዚአብሔር ከእርስዎ ጋር ይሁን።\n\n` +
    `የቴሌግራም መለያዎ ተገናኝቷል፣ ነገር ግን የማኅበሩ አካውንትዎ ገና አልጸደቀም ወይም ታግዷል።\n` +
    `እባክዎ የማኅበሩን አስተዳዳሪ ያነጋግሩ።`,

  welcomeUnlinked:
    `ሰላም እግዚአብሔር ከእርስዎ ጋር ይሁን።\n\n` +
    `ወደ ${MAHBERE_BRANDING.fullNameAm} ይፋዊ የቴሌግራም ቦት እንኳን በደህና መጡ።\n` +
    `ይህን ቦት ለመጠቀም መጀመሪያ የጸደቀ የዲያቆን መለያዎን ማገናኘት አለብዎት።\n\n` +
    `መለያዎን ለማገናኘት፦\n` +
    `1. በድረ-ገጹ የግል ዳሽቦርድዎ ውስጥ "ቴሌግራም አገናኝ" የሚለውን ይጫኑ።\n` +
    `2. የተሰጠዎትን ባለ 8-ፊደል/ቁጥር ኮድ እዚህ /link <ኮድ> በማለት ይላኩ (ለምሳሌ፦ /link ABCD-2345)።`,

  help:
    `የ${MAHBERE_BRANDING.fullNameAm} ቦት መመሪያ፦\n\n` +
    `/start - መነሻ እና የመለያ ሁኔታ\n` +
    `/link <ኮድ> - የድረ-ገጽ መለያዎን ከቴሌግራም ጋር ለማገናኘት\n` +
    `/zikr - የሚቀጥለውን የዝክር ተራ ቀን እና ተረኛ ዲያቆናት ለማየት\n` +
    `/status - የመለያዎን የማረጋገጫ ሁኔታ ለማየት\n` +
    `/help - ይህን መመሪያ ለማየት`,

  linkMissingCode:
    `እባክዎ የማረጋገጫ ኮድዎን ያስገቡ።\nምሳሌ፦ /link ABCD-2345`,

  linkSuccess: (name: string) =>
    `እንኳን ደስ አለዎት ${name}!\n` +
    `የቴሌግራም መለያዎ ከ${MAHBERE_BRANDING.fullNameAm} መለያዎ ጋር በተሳካ ሁኔታ ተገናኝቷል።\n\n` +
    `የሚቀጥለውን ዝክር ተራ ለማየት /zikr ይጠቀሙ።`,

  linkInvalidOrExpired:
    `ያስገቡት የማረጋገጫ ኮድ ልክ አይደለም ወይም ጊዜው አልፎበታል።\n` +
    `እባክዎ በድረ-ገጹ ዳሽቦርድ አዲስ ኮድ አውጥተው እንደገና ይሞክሩ።`,

  linkNotApproved:
    `መለያዎ ገና በአስተዳዳሪ አልጸደቀም። መለያዎ ከጸደቀ በኋላ ቴሌግራም ማገናኘት ይችላሉ።`,

  linkConflict:
    `ይህ የቴሌግራም መለያ ከሌላ የማኅበር አባል መለያ ጋር አስቀድሞ ተገናኝቷል።`,

  accessDeniedUnlinked:
    `ይህን አገልግሎት ለማግኘት መጀመሪያ የጸደቀ መለያዎን ማገናኘት አለብዎት።\n` +
    `ለመጀመር /start ወይም /link <ኮድ> ይላኩ።`,

  accessDeniedNotApproved:
    `ይቅርታ፣ የማኅበሩ አካውንትዎ በአሁኑ ጊዜ አልጸደቀም ወይም ታግዷል።\n` +
    `ለተጨማሪ መረጃ አስተዳዳሪውን ያነጋግሩ።`,

  statusApproved: (name: string) =>
    `የመለያ ሁኔታ፦ የጸደቀ እና ከቴሌግራም ጋር የተገናኘ\nስም፦ ${name}`,

  noUpcomingZikrTera:
    `በአሁኑ ጊዜ የተረጋገጠ የሚቀጥል የዝክር ተራ መርሐ ግብር የለም።`,

  unknownCommand:
    `ያልታወቀ ትዕዛዝ ወይም መልዕክት ነው።\nየሚገኙ ትዕዛዞችን ለማየት /help ይጫኑ።`,

  genericError:
    `ይቅርታ፣ ጊዜያዊ የስርዓት ችግር አጋጥሟል። እባክዎ ትንሽ ቆይተው እንደገና ይሞክሩ።`,
} as const;

export function formatUpcomingZikrMessageAm(params: {
  event: ZikrTeraDispatchEventInfo;
  isCurrentUserAssigned: boolean;
  assignedDeacons: DeaconDisplayInfo[];
  coServants: DeaconDisplayInfo[];
}): string {
  const ethDate = formatEthiopianDateAm(params.event);
  const deaconsList = params.assignedDeacons
    .map((d, idx) => `${idx + 1}. ${displayDeaconName(d)}`)
    .join('\n');

  let message =
    `የሚቀጥለው የ${MAHBERE_BRANDING.shortNameAm} ዝክር ተራ\n\n` +
    `📅 የኢትዮጵያ ቀን፦ ${ethDate}\n` +
    `📆 የግሪጎሪያን ቀን፦ ${params.event.gregorianIsoDate}\n\n` +
    `ተረኛ ዲያቆናት (3)፦\n${deaconsList}`;

  if (params.isCurrentUserAssigned) {
    const coNames = params.coServants.map(displayDeaconName).join(' እና ');
    message +=
      `\n\n✅ እርስዎ ለዚህ ወር ዝክር ተራ ከተመደቡት 3 ዲያቆናት አንዱ ነዎት።` +
      (coNames ? `\nአብረውዎ የሚያገለግሉት፦ ${coNames}` : '');
  }

  return message;
}

export function formatAssignmentMessageAm(params: {
  recipientId: string;
  event: ZikrTeraDispatchEventInfo;
  assignedDeacons: DeaconDisplayInfo[];
}): string {
  const ethDate = formatEthiopianDateAm(params.event);
  const coServants = params.assignedDeacons
    .filter((d) => d.id !== params.recipientId)
    .map(displayDeaconName);

  return (
    `🔔 የዝክር ተራ የአገልግሎት ምደባ ማሳወቂያ\n\n` +
    `ሰላም፣ መጪው እሁድ ለሚከበረው የ${MAHBERE_BRANDING.shortNameAm} ዝክር ተራ ከተመደቡት ሦስት ዲያቆናት መካከል ተመድበዋል።\n\n` +
    `📅 ቀን (በኢትዮጵያ)፦ እሁድ ${ethDate}\n` +
    `📆 ቀን (እ.ኤ.አ.)፦ ${params.event.gregorianIsoDate}\n` +
    `👥 አብረውዎ የተመደቡ ዲያቆናት፦ ${coServants.join(' እና ')}\n\n` +
    `እግዚአብሔር አገልግሎትዎን ይባርክ።`
  );
}

export function formatAnnouncementMessageAm(params: {
  event: ZikrTeraDispatchEventInfo;
  assignedDeacons?: DeaconDisplayInfo[];
}): string {
  const ddMmYyyyEth = formatEthiopianSlashDate(params.event);
  return (
    `እንደምን ቆያቹ ወንድሞች ዲያቆናት\n` +
    `የ${MAHBERE_BRANDING.fullNameAm} አባላት በሙሉ እሁድ በቀን ${ddMmYyyyEth} ዓ.ም የቅዱስ እስጢፋኖስ የዝክር መርሐ ግብር ስለሚኖረን ከዐውደ ምህረት ፕሮግራም በኃላ በደ/መ/መ/ካ ግቢ ውስጥ በመገኘት የበረከቱ ተካፋይ እንድትሆኑ ስንል ጥሪያችንን እናስተላልፋለን።`
  );
}

export function formatReminderMessageAm(params: {
  daysBefore: number;
  event: ZikrTeraDispatchEventInfo;
  assignedDeacons?: DeaconDisplayInfo[];
}): string {
  const ddMmYyyyEth = formatEthiopianSlashDate(params.event);
  const dayText =
    params.daysBefore === 0
      ? 'ዛሬ እሁድ ነው'
      : params.daysBefore === 1
        ? 'ነገ እሁድ (1 ቀን ቀረው)'
        : `መጪው እሁድ (ከ${params.daysBefore} ቀናት በኋላ)`;

  return (
    `⏰ ማስታወሻ (${dayText})\n\n` +
    `እንደምን ቆያቹ ወንድሞች ዲያቆናት\n` +
    `የ${MAHBERE_BRANDING.fullNameAm} አባላት በሙሉ እሁድ በቀን ${ddMmYyyyEth} ዓ.ም የቅዱስ እስጢፋኖስ የዝክር መርሐ ግብር ስለሚኖረን ከዐውደ ምህረት ፕሮግራም በኃላ በደ/መ/መ/ካ ግቢ ውስጥ በመገኘት የበረከቱ ተካፋይ እንድትሆኑ ስንል ጥሪያችንን እናስተላልፋለን።`
  );
}
