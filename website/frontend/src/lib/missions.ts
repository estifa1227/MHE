import type { PublicContentItem } from '../lib/api';

export interface CoreMissionFallback {
  slug: string;
  titleEn: string;
  titleAm: string;
  summaryEn: string;
  summaryAm: string;
  bodyEn: string;
  bodyAm: string;
}

export const CORE_MISSIONS: CoreMissionFallback[] = [
  {
    slug: 'mission-rural-churches',
    titleEn: 'Supporting Closed Rural Churches',
    titleAm: 'የተዘጉ የገጠር አብያተ ክርስቲያናትን መደገፍ',
    summaryEn:
      'Reopening and sustaining closed rural churches through religious service and financial assistance.',
    summaryAm:
      'የተዘጉ የገጠር አብያተ ክርስቲያናትን በመንፈሳዊ አገልግሎት እና በገንዘብ ድጋፍ ዳግም መክፈትና ማጠናከር።',
    bodyEn:
      'We mobilize deacons and community support to restore liturgical worship, provide essential sacred materials, and sustain rural parishes facing hardship.',
    bodyAm:
      'የገጠር አብያተ ክርስቲያናትን ቅዳሴና አገልግሎት ለማስቀጠል ዲያቆናትን፣ አስፈላጊ ንዋየ ቅድሳትን እና የገንዘብ ድጋፍን በማሰባሰብ አገልግሎት እንዲቀጥል እናደርጋለን።',
  },
  {
    slug: 'mission-deacon-training',
    titleEn: 'Deacon Training & Formation',
    titleAm: 'የዲያቆናት ሥልጠና እና መንፈሳዊ ተሃድሶ',
    summaryEn:
      'Training young deacons and preparing them to serve effectively in the Church.',
    summaryAm:
      'ወጣት ዲያቆናትን በትምህርተ ሃይማኖት እና በሥርዓተ ቤተ ክርስቲያን አሠልጥኖ ለብቁ አገልግሎት ማዘጋጀት።',
    bodyEn:
      'Through structured mentorship, liturgical instruction, and spiritual formation, young deacons gain the knowledge and discipline required for faithful altar and community service.',
    bodyAm:
      'በተቀናጀ መንፈሳዊ ትምህርት፣ በቅዳሴና በሥርዓተ ቤተ ክርስቲያን ሥልጠና ወጣት ዲያቆናት ለቤተ ክርስቲያን ታማኝና ብቁ አገልጋዮች እንዲሆኑ እንቀርጻለን።',
  },
  {
    slug: 'mission-honoring-saint-stephen',
    titleEn: 'Honoring Liqe Deacons Saint Stephen',
    titleAm: 'የሊቀ ዲያቆናት ቅዱስ እስጢፋኖስን መታሰቢያ ማክበር',
    summaryEn:
      'Remembering, celebrating, and upholding the spiritual legacy of Liqe Deacons Saint Stephen.',
    summaryAm:
      'የሊቀ ዲያቆናት ቅዱስ እስጢፋኖስን መንፈሳዊ ቅርስ፣ ጽናት እና አገልግሎት መዘከርና ማስቀጠል።',
    bodyEn:
      'Every month and feast day, our Mahbere gathers in prayer, remembrance, and service inspired by the faith, wisdom, and martyrdom of Liqe Deacons Saint Stephen.',
    bodyAm:
      'በየወሩ እና በዓመታዊ በዓላት የሊቀ ዲያቆናት ቅዱስ እስጢፋኖስን እምነት፣ ጥበብ እና የአገልግሎት ፍቅር በጸሎትና በበጎ ሥራ እያሰብን ቅርሱን እንጠብቃለን።',
  },
  {
    slug: 'mission-cultural-artistic',
    titleEn: 'Cultural & Artistic Development',
    titleAm: 'ባህላዊ እና ኪነ-ጥበባዊ ልማት',
    summaryEn:
      'Organizing cultural, spiritual, and artistic programs for learning and community growth.',
    summaryAm:
      'ለትምህርት እና ለማኅበረሰብ እድገት የሚውሉ ባህላዊ፣ መንፈሳዊ እና ኪነ-ጥበባዊ መርሐ ግብሮችን ማዘጋጀት።',
    bodyEn:
      'We foster sacred hymns (Mezmur), literature, spiritual drama, and heritage programs that educate youth and enrich the broader Orthodox community.',
    bodyAm:
      'መንፈሳዊ መዝሙራትን፣ ሥነ-ጽሑፍን፣ ትምህርታዊ ትርዒቶችን እና ባህላዊ እሴቶችን የሚያሳድጉ መርሐ ግብሮችን በማዘጋጀት ለወጣቶችና ለማኅበረሰቡ እድገት እንሠራለን።',
  },
];

export function mergeMissionsWithFallback(
  fromApi: PublicContentItem[],
): CoreMissionFallback[] {
  if (fromApi.length > 0) {
    return fromApi.map((m) => ({
      slug: m.slug,
      titleEn: m.titleEn,
      titleAm: m.titleAm,
      summaryEn: m.summaryEn ?? m.bodyEn.slice(0, 140),
      summaryAm: m.summaryAm ?? m.bodyAm.slice(0, 140),
      bodyEn: m.bodyEn,
      bodyAm: m.bodyAm,
    }));
  }
  return CORE_MISSIONS;
}
