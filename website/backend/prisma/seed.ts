import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient, Role, AccountStatus, ContentCategory } from '@prisma/client';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  // 1. Default system settings (safe to upsert without an author)
  await prisma.systemSetting.upsert({
    where: { key: 'zikr_tera_reminder_days' },
    update: {},
    create: {
      key: 'zikr_tera_reminder_days',
      value: [3, 1],
      description: 'Days before scheduled Zikr Tera to send Telegram reminders',
    },
  });

  await prisma.systemSetting.upsert({
    where: { key: 'zikr_tera_auto_notify_members' },
    update: {},
    create: {
      key: 'zikr_tera_auto_notify_members',
      value: true,
      description: 'Whether linked opted-in deacons receive monthly Zikr Tera alerts upon confirmation',
    },
  });

  await prisma.systemSetting.upsert({
    where: { key: 'mewachoDueEthiopianDay' },
    update: {},
    create: {
      key: 'mewachoDueEthiopianDay',
      value: 17,
      description: 'Ethiopian day of month (1-30) after which unpaid Mewacho contributions become overdue',
    },
  });

  await prisma.systemSetting.upsert({
    where: { key: 'mewachoMonthlyAmountEtb' },
    update: {},
    create: {
      key: 'mewachoMonthlyAmountEtb',
      value: 250,
      description: 'Default expected monthly Mewacho contribution amount in ETB',
    },
  });

  await prisma.systemSetting.upsert({
    where: { key: 'mewachoReminderEnabled' },
    update: {},
    create: {
      key: 'mewachoReminderEnabled',
      value: true,
      description: 'Whether automated overdue Mewacho reminders are sent after the monthly due day',
    },
  });

  await prisma.systemSetting.upsert({
    where: { key: 'site_identity' },
    update: {},
    create: {
      key: 'site_identity',
      value: {
        siteNameEn:
          'Arba Minch De/Me/Medhanealem Cathedral Mahbere Estifanos',
        siteNameAm: 'አርባምንጭ ደ/መ/መድኃኔዓለም ካቴድራል ማኅበረ እስጢፋኖስ',
        subtitleEn: 'Ethiopian Orthodox Tewahedo Deacons Fellowship',
        subtitleAm: 'የኢትዮጵያ ኦርቶዶክስ ተዋሕዶ ዲያቆናት ማኅበር',
        heroBadgeEn: 'Ethiopian Orthodox Tewahedo Deacons Organization',
        heroBadgeAm: 'የኢትዮጵያ ኦርቶዶክስ ተዋሕዶ ዲያቆናት ማኅበር',
        heroTitleEn:
          'Arba Minch De/Me/Medhanealem Cathedral Mahbere Estifanos',
        heroTitleAm: 'አርባምንጭ ደ/መ/መድኃኔዓለም ካቴድራል ማኅበረ እስጢፋኖስ',
        heroSubtitleEn:
          'Serving the Church through deacon formation, supporting closed rural parishes, preserving sacred heritage, and honoring the spiritual legacy of Liqe Deacons Saint Stephen.',
        heroSubtitleAm:
          'ወጣት ዲያቆናትን በማሠልጠን፣ የተዘጉ የገጠር አብያተ ክርስቲያናትን በመደገፍ፣ መንፈሳዊ ቅርስን በመጠበቅ እና የሊቀ ዲያቆናት ቅዱስ እስጢፋኖስን ፈለግ በመከተል ቤተ ክርስቲያንን እናገለግላለን።',
        emblemTitleAm: 'ሊቀ ዲያቆናት ቅዱስ እስጢፋኖስ',
        emblemTitleEn: 'Liqe Deacons Saint Stephen',
        emblemQuoteEn:
          '“Full of faith and power, doing great wonders and service among the people.”',
        emblemQuoteAm:
          '«በእምነትና በመንፈስ ቅዱስ ጸጋ ተሞልቶ በሕዝብ መካከል ታላቅ አገልግሎትን ይፈጽም ነበር።»',
        contactLocationEn:
          'Arba Minch, Ethiopia (De/Me/Medhanealem Cathedral)',
        contactLocationAm:
          'አርባምንጭ፣ ኢትዮጵያ (ደ/መ/መድኃኔዓለም ካቴድራል)',
        contactEmail: '',
        contactPhone: '',
        footerTaglineEn:
          'Upholding the spiritual legacy of Liqe Deacons Saint Stephen through liturgical service, deacon formation, and support for rural churches.',
        footerTaglineAm:
          'የሊቀ ዲያቆናት ቅዱስ እስጢፋኖስን መንፈሳዊ ቅርስ በቅዳሴ አገልግሎት፣ በዲያቆናት ሥልጠና እና የገጠር አብያተ ክርስቲያናትን በመደገፍ እንጠብቃለን።',
      },
      description: 'Public website branding, home hero text, and contact details',
    },
  });

  // 2. Initial Admin account (only if SEED_ADMIN_PASSWORD is explicitly configured)
  const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD?.trim();

  if (!adminEmail || !adminPassword || adminPassword.startsWith('CHANGE_ME')) {
    console.warn(
      'Skipping admin & bilingual CMS seed: set valid SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD in .env to seed initial admin and public content.',
    );
    return;
  }

  const passwordHash = await bcrypt.hash(adminPassword, 12);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail.toLowerCase() },
    update: {
      role: Role.ADMIN,
      status: AccountStatus.APPROVED,
    },
    create: {
      email: adminEmail.toLowerCase(),
      passwordHash,
      fullName: 'Mahbere Administrator',
      fullNameAm: 'የማኅበሩ አስተዳዳሪ',
      role: Role.ADMIN,
      status: AccountStatus.APPROVED,
      approvedAt: new Date(),
      isPublicProfileVisible: false,
    },
  });

  // 3. Seed the 4 core bilingual Mission items & About section from PROJECT_SPEC Section 2
  const initialContents = [
    {
      category: ContentCategory.ABOUT,
      slug: 'about-saint-stephen-mahbere',
      sortOrder: 1,
      titleEn: 'About Mahbere Estifanos',
      titleAm: 'ስለ አርባምንጭ ደ/መ/መድኃኔዓለም ካቴድራል ማኅበረ እስጢፋኖስ',
      summaryEn:
        'An Ethiopian Orthodox Tewahedo organization dedicated to serving deacons, supporting rural churches, and preserving spiritual heritage.',
      summaryAm:
        'ዲያቆናትን ለማገልገል፣ የተዘጉ የገጠር አብያተ ክርስቲያናትን ለመደገፍ እና መንፈሳዊ ቅርስን ለመጠበቅ የተቋቋመ የኢትዮጵያ ኦርቶዶክስ ተዋሕዶ ማኅበር።',
      bodyEn:
        'Arba Minch De/Me/Medhanealem Cathedral Mahbere Estifanos unites deacons in spiritual fellowship, liturgical service, education, and outreach to strengthen parishes and uphold the legacy of Liqe Deacons Saint Stephen.',
      bodyAm:
        'አርባምንጭ ደ/መ/መድኃኔዓለም ካቴድራል ማኅበረ እስጢፋኖስ ዲያቆናትን በመንፈሳዊ አንድነት፣ በቤተ ክርስቲያን አገልግሎት፣ በትምህርት እና በበጎ አድራጎት በማስተባበር የሊቀ ዲያቆናት ቅዱስ እስጢፋኖስን መንፈሳዊ ቅርስ ለማስቀጠል ይሠራል።',
    },
    {
      category: ContentCategory.MISSION,
      slug: 'mission-rural-churches',
      sortOrder: 1,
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
      category: ContentCategory.MISSION,
      slug: 'mission-deacon-training',
      sortOrder: 2,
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
      category: ContentCategory.MISSION,
      slug: 'mission-honoring-saint-stephen',
      sortOrder: 3,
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
      category: ContentCategory.MISSION,
      slug: 'mission-cultural-artistic',
      sortOrder: 4,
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

  for (const item of initialContents) {
    await prisma.publicContent.upsert({
      where: { slug: item.slug },
      update: {},
      create: {
        ...item,
        isPublished: true,
        publishedAt: new Date(),
        authorId: admin.id,
      },
    });
  }

  // 4. Seed recurring Daily Liturgical Readings (17th of each month for Saint Stephen + key feasts)
  const initialDailyReadings: Array<{
    ethiopianMonth: number;
    ethiopianDay: number;
    metasebiyaAmharic: string;
    misbakGeEz: string;
    misbakAmharic: string;
    synaxariumTitle: string;
    synaxariumSummary: string;
  }> = [];

  for (let m = 1; m <= 12; m += 1) {
    initialDailyReadings.push({
      ethiopianMonth: m,
      ethiopianDay: 17,
      metasebiyaAmharic:
        'ሊቀ ዲያቆናት ቅዱስ እስጢፋኖስ ቀዳሜ ሰማዕት (የማኅበራችን ጠባቂ ቅዱስ)',
      misbakGeEz:
        'ጸገየ ጻድቅ ከመ በቀልት፤\nወበዝኀ ከመ ዘግባ ዘሊባኖስ፤\nትኩላን እሙንቱ ውስተ ቤተ እግዚአብሔር።',
      misbakAmharic:
        'ጻድቅ እንደ ዘንባባ ያብባል፤ እንደ ሊባኖስ ዝግባም ያድጋል፤ በእግዚአብሔር ቤት ውስጥ ተተክለዋል። (መዝ. ፺፩፥፲፪)',
      synaxariumTitle: 'የሊቀ ዲያቆናት ቅዱስ እስጢፋኖስ ቀዳሜ ሰማዕት ወርሐዊ መታሰቢያ',
      synaxariumSummary:
        'ከሰባቱ ዲያቆናት የመጀመሪያውና አለቃቸው የሆነው ቅዱስ እስጢፋኖስ በእምነትና በመንፈስ ቅዱስ ጸጋ ተሞልቶ ታላላቅ ድንቆችንና የቸርነት አገልግሎትን የፈጸመ ቀዳሚ ሰማዕት ነው። ስለ ክርስቶስ ስም ሰማዕትነትን በተቀበለ ጊዜ ሰማያት ተከፍተው የእግዚአብሔርን ክብር ተመልክቶ ለገዳዮቹ ይቅርታን ለምኖ ነፍሱን ለጌታ ሰጥቷል።',
    });
  }

  initialDailyReadings.push(
    {
      ethiopianMonth: 1,
      ethiopianDay: 1,
      metasebiyaAmharic: 'ቅዱስ ዮሐንስ መጥምቅ (ርዕሰ ዐውደ ዓመት) እና ቅዱስ በርተሎሜዎስ',
      misbakGeEz:
        'ትባርክ አክሊለ ዓመተ ምሕረትከ፤\nወይጸግቡ ጠላተ ገዳምከ፤\nወይትፌሥሑ አድባር በሐሴት።',
      misbakAmharic:
        'የቸርነትህን ዓመት ታቀዳጃለህ፥ ምድረ በዳውም ይጠግባል፥ ኮረብቶችም በደስታ ይታጠቃሉ። (መዝ. ፷፬፥፲፩)',
      synaxariumTitle: 'ርዕሰ ዐውደ ዓመት — የቅዱስ ዮሐንስ መጥምቅ መታሰቢያ',
      synaxariumSummary:
        'የኢትዮጵያ ኦርቶዶክስ ተዋሕዶ ቤተ ክርስቲያን አዲሱን ዓመት በቅዱስ ዮሐንስ መጥምቅ ስም ትጀምራለች። ቀኑ የንስሐ፣ የምስጋና እና የበረከት መጀመሪያ ተደርጎ ይከበራል።',
    },
    {
      ethiopianMonth: 3,
      ethiopianDay: 18,
      metasebiyaAmharic: 'ቅዱስ ፊልጶስ ዲያቆን እና አቡነ ኤዎስጣቴዎስ ጻድቅ',
      misbakGeEz:
        'ክቡር ሞቱ ለጻድቅ በቅድመ እግዚአብሔር፤\nእግዚኦ አነ ገብርከ ወወልደ አመትከ።',
      misbakAmharic:
        'የቅዱሳኑ ሞት በእግዚአብሔር ፊት የከበረ ነው፤ አቤቱ እኔ ባሪያህ የባሪያህም ልጅ ነኝ። (መዝ. ፻፲፭፥፮)',
      synaxariumTitle: 'የቅዱስ ፊልጶስ ዲያቆን እና የአቡነ ኤዎስጣቴዎስ መታሰቢያ',
      synaxariumSummary:
        'ከሰባቱ ዲያቆናት አንዱ የሆነው ቅዱስ ፊልጶስ በሰማርያና በጋዛ መንገድ ወንጌልን በመስበክ የኢትዮጵያዊውን ጃንደረባ ያጠመቀ ሐዋርያዊ ዲያቆን ነው።',
    },
    {
      ethiopianMonth: 3,
      ethiopianDay: 21,
      metasebiyaAmharic: 'እመቤታችን ቅድስት ድንግል ማርያም — ጽዮን ማርያም',
      misbakGeEz:
        'እስመ ኃረያ እግዚአብሔር ለጽዮን፤\nወአብደራ ከመ ትኩኖ ማኅደሮ።',
      misbakAmharic:
        'እግዚአብሔር ጽዮንን መርጧታልና፥ ማደሪያውም ትሆን ዘንድ ወድዷታልና። (መዝ. ፻፴፩፥፲፫)',
      synaxariumTitle: 'የእመቤታችን ቅድስት ድንግል ማርያም (ኅዳር ጽዮን) በዓል',
      synaxariumSummary:
        'ታቦተ ጽዮንና የእመቤታችን ቅድስት ድንግል ማርያም መንፈሳዊ ክብር በኢትዮጵያ ቤተ ክርስቲያን በታላቅ ምስጋናና ዝማሬ የሚከበርበት ታላቅ በዓል ነው።',
    },
    {
      ethiopianMonth: 4,
      ethiopianDay: 29,
      metasebiyaAmharic: 'ልደተ እግዚእነ ኢየሱስ ክርስቶስ (ገና / በዓለ ወልድ)',
      misbakGeEz:
        'እግዚአብሔር ይቤለኒ ወልድየ አንተ፤\nወአነ ዮም ወለድኩከ።',
      misbakAmharic:
        'እግዚአብሔር አለኝ፦ አንተ ልጄ ነህ፥ እኔ ዛሬ ወለድሁህ። (መዝ. ፪፥፯)',
      synaxariumTitle: 'የጌታችንና የመድኃኒታችን የኢየሱስ ክርስቶስ በዓለ ልደት',
      synaxariumSummary:
        'አምላክ ሰው ሆኖ በቤተልሔም የተወለደበት፣ መላእክትና እረኞች በአንድነት የዘመሩበት የሰላምና የድኅነት ታላቅ በዓል ነው።',
    },
  );

  for (const reading of initialDailyReadings) {
    const existing = await prisma.dailyLiturgicalReading.findFirst({
      where: {
        ethiopianMonth: reading.ethiopianMonth,
        ethiopianDay: reading.ethiopianDay,
        ethiopianYear: null,
      },
    });
    if (!existing) {
      await prisma.dailyLiturgicalReading.create({
        data: {
          ...reading,
          ethiopianYear: null,
          updatedById: admin.id,
        },
      });
    }
  }

  console.log(`Seed complete. Admin account ensured for ${admin.email}.`);
}

main()
  .catch((error) => {
    console.error('Database seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
