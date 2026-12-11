import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { chromium } from 'playwright';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

dotenv.config({ path: path.join(ROOT_DIR, '.env') });

const BASE_URL = (process.env.GUIDE_URL || 'http://localhost:4173').replace(/\/+$/, '');
const BACKEND_URL = (process.env.GUIDE_API_URL || 'http://localhost:4000').replace(/\/+$/, '');
const DEMO_CONTACT_EMAIL = process.env.GUIDE_CONTACT_EMAIL?.trim() || '';
const DEMO_EMAIL = process.env.GUIDE_DEMO_EMAIL?.trim() || '';
const DEMO_PASSWORD = process.env.GUIDE_DEMO_PASSWORD?.trim() || '';
const OUTPUT_DIR = path.join(ROOT_DIR, 'website', 'frontend', 'public', 'videos');
const DESKTOP_VIDEO_PATH = path.join(OUTPUT_DIR, 'mahbere-guide.webm');
const MOBILE_VIDEO_PATH = path.join(OUTPUT_DIR, 'mahbere-guide-mobile.webm');

const FALLBACK_SITE_IDENTITY = {
  siteNameEn: 'Arba Minch De/Me/Medhanealem Cathedral Mahbere Estifanos',
  siteNameAm: 'አርባምንጭ ደ/መ/መድኃኔዓለም ካቴድራል ማኅበረ እስጢፋኖስ',
  subtitleEn: 'Ethiopian Orthodox Tewahedo Deacons Fellowship',
  subtitleAm: 'የኢትዮጵያ ኦርቶዶክስ ተዋሕዶ ዲያቆናት ማኅበር',
  heroBadgeEn: 'Ethiopian Orthodox Tewahedo Deacons Organization',
  heroBadgeAm: 'የኢትዮጵያ ኦርቶዶክስ ተዋሕዶ ዲያቆናት ማኅበር',
  heroTitleEn: 'Arba Minch De/Me/Medhanealem Cathedral Mahbere Estifanos',
  heroTitleAm: 'አርባምንጭ ደ/መ/መድኃኔዓለም ካቴድራል ማኅበረ እስጢፋኖስ',
  heroSubtitleEn:
    'Serving the Church through deacon formation, supporting closed rural parishes, preserving sacred heritage, and honoring the spiritual legacy of Liqe Deacons Saint Stephen.',
  heroSubtitleAm:
    'ወጣት ዲያቆናትን በማሠልጠን፣ የተዘጉ የገጠር አብያተ ክርስቲያናትን በመደገፍ፣ መንፈሳዊ ቅርስን በመጠበቅ እና የሊቀ ዲያቆናት ቅዱስ እስጢፋኖስን ፈለግ በመከተል ቤተ ክርስቲያንን እናገለግላለን።',
  emblemTitleAm: 'ሊቀ ዲያቆናት ቅዱስ እስጢፋኖስ',
  emblemTitleEn: 'Liqe Deacons Saint Stephen',
  emblemQuoteEn: '“Full of faith and power, doing great wonders and service among the people.”',
  emblemQuoteAm: '«በእምነትና በመንፈስ ቅዱስ ጸጋ ተሞልቶ በሕዝብ መካከል ታላቅ አገልግሎትን ይፈጽም ነበር።»',
  contactLocationEn: 'Arba Minch, Ethiopia (De/Me/Medhanealem Cathedral)',
  contactLocationAm: 'አርባምንጭ፣ ኢትዮጵያ (ደ/መ/መድኃኔዓለም ካቴድራል)',
  contactEmail: DEMO_CONTACT_EMAIL,
  contactPhone: '+251 46 881 0000',
  telegramUrl: 'https://t.me/saint_stephen_mahbere',
  facebookUrl: 'https://facebook.com/saintstephenmahbere',
  youtubeUrl: 'https://youtube.com/@saintstephenmahbere',
  footerTaglineEn:
    'Upholding the spiritual legacy of Liqe Deacons Saint Stephen through liturgical service, deacon formation, and support for rural churches.',
  footerTaglineAm:
    'የሊቀ ዲያቆናት ቅዱስ እስጢፋኖስን መንፈሳዊ ቅርስ በቅዳሴ አገልግሎት፣ በዲያቆናት ሥልጠና እና የገጠር አብያተ ክርስቲያናትን በመደገፍ እንጠብቃለን።',
};

const FALLBACK_DAILY_LITURGICAL = {
  dateInfo: {
    ethiopianYear: 2019,
    ethiopianMonth: 3,
    ethiopianDay: 17,
    monthNameEn: 'Hidar',
    monthNameAm: 'ኅዳር',
    geezDay: '፲፯',
    geezYear: '፳፻፲፱',
    formattedGeezAm: 'ኅዳር ፲፯ ፳፻፲፱ ዓ.ም.',
    formattedNumericAm: 'ኅዳር 17 2019 ዓ.ም.',
    formattedEn: 'Hidar 17, 2019 E.C.',
    weekday: 4,
    weekdayNameAm: 'ሐሙስ',
    weekdayNameEn: 'Thursday',
    gregorianIsoDate: '2026-11-26',
    isPatronSaintDay: true,
    defaultCommemoration: {
      day: 17,
      amharic: 'ሊቀ ዲያቆናት ቅዱስ እስጢፋኖስ (ሰማዕት)',
      english: 'Liqe Deacons Saint Stephen (Protomartyr)',
      isPatronSaint: true,
    },
  },
  isToday: true,
  source: 'DEFAULT_MONTHLY',
  reading: {
    id: 'demo-daily-17',
    ethiopianMonth: 3,
    ethiopianDay: 17,
    ethiopianYear: null,
    metasebiyaAmharic: 'ሊቀ ዲያቆናት ቅዱስ እስጢፋኖስ ቀዳሚ ሰማዕት',
    metasebiyaEnglish: 'Liqe Deacons Saint Stephen the Protomartyr',
    misbakGeEz: 'መዝ· ፻፬ ቍ· ፲፬ – ፲፭\nዘአንበረ ጽድቆ በላዕለ ርእሱ፤\nወተአምነ በእግዚአብሔር አምላኩ።',
    misbakAmharic: 'ወንጌል፦ ሉቃስ ም· ፬ ቍ· ፳፭ – ፵፫ • ቅዳሴ፦ ዘእግዝእትነ',
    synaxariumTitle: 'የሊቀ ዲያቆናት ቅዱስ እስጢፋኖስ ወርሃዊ መታሰቢያ',
    synaxariumSummary:
      'ቅዱስ እስጢፋኖስ በሐዋርያት የተመረጠ የመጀመሪያው ሊቀ ዲያቆናት እና ቀዳሚ ሰማዕት ሲሆን በእምነትና በመንፈስ ቅዱስ ጸጋ ተሞልቶ ታላቅ አገልግሎትን የፈጸመ ቅዱስ አባት ነው።',
    updatedAt: null,
  },
};

const DEMO_DEACON_USER = {
  id: 'demo-deacon-01',
  email: DEMO_EMAIL,
  fullName: 'Dawit Bekele',
  fullNameAm: 'ዳዊት በቀለ',
  title: 'Dn.',
  titleAm: 'ዲያቆን',
  role: 'DEACON',
  status: 'APPROVED',
  phone: '+251911000000',
  serviceStartYear: 2015,
  isPublicProfileVisible: true,
  telegramNotificationsEnabled: true,
  telegramLink: null,
  activeCommittees: [],
};

async function launchHeadlessBrowser() {
  const attempts = [
    { label: 'Playwright Chromium', options: { headless: true } },
    { label: 'Google Chrome channel', options: { headless: true, channel: 'chrome' } },
    { label: 'Microsoft Edge channel', options: { headless: true, channel: 'msedge' } },
  ];

  let lastError;
  for (const attempt of attempts) {
    try {
      const browser = await chromium.launch(attempt.options);
      console.log(`Launched browser using: ${attempt.label}`);
      return browser;
    } catch (err) {
      lastError = err;
    }
  }
  throw new Error(
    `Could not launch any headless Chromium/Chrome/Edge browser: ${lastError?.message || lastError}`,
  );
}

async function ensurePreviewReachable() {
  try {
    const res = await fetch(BASE_URL, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
  } catch (err) {
    throw new Error(
      `Vite preview server is not reachable at ${BASE_URL} (${err.message}). Start it first on port 4173.`,
    );
  }
}

async function setupApiRoutes(page) {
  let demoSignedIn = false;

  await page.route('**/api/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const apiPath = url.pathname;
    const method = req.method().toUpperCase();

    if (apiPath.startsWith('/api/public/')) {
      try {
        const upstream = await fetch(`${BACKEND_URL}${apiPath}${url.search}`, {
          signal: AbortSignal.timeout(2500),
        });
        if (upstream.ok) {
          const body = await upstream.text();
          await route.fulfill({
            status: upstream.status,
            contentType: upstream.headers.get('content-type') || 'application/json',
            body,
          });
          return;
        }
      } catch {
        // Backend offline; use realistic fallback payload below
      }

      if (apiPath === '/api/public/site-config') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ siteIdentity: FALLBACK_SITE_IDENTITY }),
        });
        return;
      }

      if (apiPath === '/api/public/overview') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            about: [],
            missions: [],
            activities: [
              {
                id: 'act-1',
                type: 'ACTIVITY',
                titleEn: 'Rural Church Liturgical Support',
                titleAm: 'የገጠር አብያተ ክርስቲያናት ድጋፍ',
                bodyEn: 'Providing vestments, service books, and deacon outreach to rural parishes around Arba Minch.',
                bodyAm: 'በአርባምንጭ ዙሪያ ላሉ የገጠር አብያተ ክርስቲያናት ንዋየ ቅድሳት እና የቅዳሴ አገልግሎት ድጋፍ ማድረግ።',
                imageUrl: null,
                isPublished: true,
                publishedAt: new Date().toISOString(),
                createdAt: new Date().toISOString(),
              },
            ],
            news: [
              {
                id: 'news-1',
                type: 'NEWS',
                titleEn: 'Monthly Saint Stephen Gathering (17th)',
                titleAm: 'ወርሃዊ የሊቀ ዲያቆናት ቅዱስ እስጢፋኖስ መታሰቢያ',
                bodyEn: 'All Mahbere deacons gather on the first Sunday following the 17th at Arba Minch Medhanealem Cathedral.',
                bodyAm: 'ከየወሩ ፲፯ በኋላ በሚመጣው የመጀመሪያ እሑድ በአርባምንጭ መድኃኔዓለም ካቴድራል ወርሃዊ መንፈሳዊ ጉባኤ ይካሄዳል።',
                imageUrl: null,
                isPublished: true,
                publishedAt: new Date().toISOString(),
                createdAt: new Date().toISOString(),
              },
            ],
            gallery: [],
            featuredDeacons: [
              {
                id: 'deacon-1',
                fullName: 'Dawit Bekele',
                fullNameAm: 'ዳዊት በቀለ',
                title: 'Dn.',
                titleAm: 'ዲያቆን',
                publicTitle: 'Liturgical Choir & Youth Formation',
                publicTitleAm: 'የቅዳሴ እና የወጣቶች አገልግሎት',
                publicBio: 'Serving Arba Minch De/Me/Medhanealem Cathedral in liturgical service and rural outreach.',
                publicBioAm: 'በአርባምንጭ ደ/መ/መድኃኔዓለም ካቴድራል በቅዳሴ እና በገጠር አብያተ ክርስቲያናት ድጋፍ በማገልገል ላይ።',
                publicAchievements: null,
                publicAchievementsAm: null,
                avatarUrl: null,
                serviceStartYear: 2015,
              },
            ],
            siteIdentity: FALLBACK_SITE_IDENTITY,
          }),
        });
        return;
      }

      if (apiPath === '/api/public/content') {
        const contentType = url.searchParams.get('type') || 'NEWS';
        const itemsByType = {
          ACTIVITY: [
            {
              id: 'act-1',
              type: 'ACTIVITY',
              titleEn: 'Rural Church Liturgical Support',
              titleAm: 'የገጠር አብያተ ክርስቲያናት ድጋፍ',
              bodyEn: 'Providing vestments, service books, and deacon outreach to rural parishes around Arba Minch.',
              bodyAm: 'በአርባምንጭ ዙሪያ ላሉ የገጠር አብያተ ክርስቲያናት ንዋየ ቅድሳት እና የቅዳሴ አገልግሎት ድጋፍ ማድረግ።',
              imageUrl: null,
              isPublished: true,
              publishedAt: new Date().toISOString(),
              createdAt: new Date().toISOString(),
            },
            {
              id: 'act-2',
              type: 'ACTIVITY',
              titleEn: 'Sunday School & Deacon Formation',
              titleAm: 'የሰንበት ትምህርት እና የዲያቆናት ሥልጠና',
              bodyEn: 'Weekly Zema, Ge\'ez reading, and liturgical service mentorship for young deacons.',
              bodyAm: 'ለወጣት ዲያቆናት ሳምንታዊ የዜማ፣ የግዕዝ እና የቅዳሴ አገልግሎት ሥልጠና።',
              imageUrl: null,
              isPublished: true,
              publishedAt: new Date().toISOString(),
              createdAt: new Date().toISOString(),
            },
          ],
          NEWS: [
            {
              id: 'news-1',
              type: 'NEWS',
              titleEn: 'Monthly Saint Stephen Gathering (17th)',
              titleAm: 'ወርሃዊ የሊቀ ዲያቆናት ቅዱስ እስጢፋኖስ መታሰቢያ',
              bodyEn: 'All Mahbere deacons gather on the first Sunday following the 17th at Arba Minch Medhanealem Cathedral.',
              bodyAm: 'ከየወሩ ፲፯ በኋላ በሚመጣው የመጀመሪያ እሑድ በአርባምንጭ መድኃኔዓለም ካቴድራል ወርሃዊ መንፈሳዊ ጉባኤ ይካሄዳል።',
              imageUrl: null,
              isPublished: true,
              publishedAt: new Date().toISOString(),
              createdAt: new Date().toISOString(),
            },
          ],
        };
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ items: itemsByType[contentType] ?? [] }),
        });
        return;
      }

      if (apiPath === '/api/public/daily-liturgical') {
        const reqDay = Number(url.searchParams.get('day') || 17);
        const reqMonth = Number(url.searchParams.get('month') || 3);
        const reqYear = Number(url.searchParams.get('year') || 2019);
        const isPatron = reqDay === 17;
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            ...FALLBACK_DAILY_LITURGICAL,
            dateInfo: {
              ...FALLBACK_DAILY_LITURGICAL.dateInfo,
              ethiopianYear: reqYear,
              ethiopianMonth: reqMonth,
              ethiopianDay: reqDay,
              isPatronSaintDay: isPatron,
            },
            reading: {
              ...FALLBACK_DAILY_LITURGICAL.reading,
              ethiopianMonth: reqMonth,
              ethiopianDay: reqDay,
            },
          }),
        });
        return;
      }
    }

    if (apiPath === '/api/auth/login' && method === 'POST') {
      demoSignedIn = true;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          accessToken: 'demo-preview-token',
          user: DEMO_DEACON_USER,
        }),
      });
      return;
    }

    if (apiPath === '/api/auth/refresh') {
      if (!demoSignedIn) {
        await route.fulfill({
          status: 401,
          contentType: 'application/json',
          body: JSON.stringify({ error: { code: 'UNAUTHORIZED', message: 'Not signed in' } }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          accessToken: 'demo-preview-token',
          user: DEMO_DEACON_USER,
        }),
      });
      return;
    }

    if (apiPath === '/api/auth/me') {
      if (!demoSignedIn) {
        await route.fulfill({
          status: 401,
          contentType: 'application/json',
          body: JSON.stringify({ error: { code: 'UNAUTHORIZED', message: 'Not signed in' } }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ user: DEMO_DEACON_USER }),
      });
      return;
    }

    if (apiPath === '/api/zikr-tera/upcoming') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ upcoming: null }),
      });
      return;
    }

    if (apiPath === '/api/mewacho/my') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          contributions: [],
          summary: {
            totalPaidAmount: 1500,
            totalVerifiedEtb: 1500,
            totalPendingEtb: 0,
            currency: 'ETB',
          },
        }),
      });
      return;
    }

    if (apiPath === '/api/notifications') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ notifications: [], unreadCount: 0 }),
      });
      return;
    }

    if (apiPath === '/api/announcements') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ announcements: [] }),
      });
      return;
    }

    if (apiPath === '/api/telegram/link-code' && method === 'POST') {
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ code: 'MHE-482917', expiresAt }),
      });
      return;
    }

    await route.continue();
  });
}

async function installGuideOverlay(context, isMobile) {
  await context.addInitScript(({ mobileMode }) => {
    try {
      if (mobileMode) {
        localStorage.removeItem('mahbere_pwa_install_dismissed');
      } else {
        localStorage.setItem('mahbere_pwa_install_dismissed', '1');
      }
      localStorage.setItem('mahbere-theme', 'light');
      if (!localStorage.getItem('mahbere_lang_v2')) {
        localStorage.setItem('mahbere_lang_v2', 'am');
      }
    } catch {
      // Ignore storage access restrictions
    }

    const ensureOverlay = () => {
      if (!document.body) return;

      if (!document.getElementById('mahbere-guide-styles')) {
        const style = document.createElement('style');
        style.id = 'mahbere-guide-styles';
        style.textContent = `
          ${mobileMode ? 'div.fixed.bottom-20.z-40 { display: none !important; }' : ''}
          #mahbere-guide-cursor {
            position: fixed;
            left: -100px;
            top: -100px;
            width: 30px;
            height: 30px;
            margin-left: -15px;
            margin-top: -15px;
            border-radius: 9999px;
            border: 3px solid #D4AF37;
            background: rgba(107, 29, 36, 0.35);
            box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.85), 0 6px 18px rgba(0, 0, 0, 0.35);
            pointer-events: none;
            z-index: 2147483647;
            transition: left 420ms cubic-bezier(0.22, 1, 0.36, 1), top 420ms cubic-bezier(0.22, 1, 0.36, 1), transform 140ms ease;
          }
          #mahbere-guide-cursor::after {
            content: '';
            position: absolute;
            left: 50%;
            top: 50%;
            width: 8px;
            height: 8px;
            margin-left: -4px;
            margin-top: -4px;
            border-radius: 9999px;
            background: #F6D365;
          }
          #mahbere-guide-cursor.clicking {
            transform: scale(0.82);
          }
          #mahbere-guide-ripple {
            position: fixed;
            left: -100px;
            top: -100px;
            width: 56px;
            height: 56px;
            margin-left: -28px;
            margin-top: -28px;
            border-radius: 9999px;
            border: 3px solid #D4AF37;
            background: rgba(212, 175, 55, 0.28);
            pointer-events: none;
            z-index: 2147483646;
            opacity: 0;
            transform: scale(0.3);
          }
          #mahbere-guide-ripple.active {
            animation: mahbere-ripple 620ms ease-out forwards;
          }
          @keyframes mahbere-ripple {
            0% { opacity: 0.95; transform: scale(0.35); }
            100% { opacity: 0; transform: scale(1.65); }
          }
          #mahbere-guide-badge {
            position: fixed;
            left: ${mobileMode ? '12px' : '16px'};
            ${mobileMode ? 'top: 64px;' : 'bottom: 16px;'}
            max-width: calc(100vw - 24px);
            padding: 8px 14px;
            border-radius: 9999px;
            background: rgba(43, 11, 14, 0.9);
            border: 1px solid rgba(212, 175, 55, 0.65);
            color: #FAF7F2;
            font-family: system-ui, -apple-system, sans-serif;
            font-size: 12px;
            font-weight: 600;
            letter-spacing: 0.01em;
            box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
            backdrop-filter: blur(8px);
            pointer-events: none;
            z-index: 2147483645;
            transition: opacity 250ms ease;
          }
        `;
        document.head.appendChild(style);
      }

      if (!document.getElementById('mahbere-guide-cursor')) {
        const cursor = document.createElement('div');
        cursor.id = 'mahbere-guide-cursor';
        document.body.appendChild(cursor);
      }
      if (!document.getElementById('mahbere-guide-ripple')) {
        const ripple = document.createElement('div');
        ripple.id = 'mahbere-guide-ripple';
        document.body.appendChild(ripple);
      }
      if (!document.getElementById('mahbere-guide-badge')) {
        const badge = document.createElement('div');
        badge.id = 'mahbere-guide-badge';
        badge.textContent = 'አርባምንጭ ደ/መ/መድኃኔዓለም ካቴድራል ማኅበረ እስጢፋኖስ';
        document.body.appendChild(badge);
      }
    };

    window.__guideEnsureOverlay = ensureOverlay;

    window.__guideMoveCursor = (x, y) => {
      ensureOverlay();
      const cursor = document.getElementById('mahbere-guide-cursor');
      if (cursor) {
        cursor.style.left = `${x}px`;
        cursor.style.top = `${y}px`;
      }
    };

    window.__guideClickRipple = (x, y) => {
      ensureOverlay();
      const cursor = document.getElementById('mahbere-guide-cursor');
      const ripple = document.getElementById('mahbere-guide-ripple');
      if (cursor) {
        cursor.style.left = `${x}px`;
        cursor.style.top = `${y}px`;
        cursor.classList.add('clicking');
        setTimeout(() => cursor.classList.remove('clicking'), 180);
      }
      if (ripple) {
        ripple.classList.remove('active');
        ripple.style.left = `${x}px`;
        ripple.style.top = `${y}px`;
        void ripple.offsetWidth;
        ripple.classList.add('active');
      }
    };

    window.__guideSetBadge = (text) => {
      ensureOverlay();
      const badge = document.getElementById('mahbere-guide-badge');
      if (badge) {
        badge.textContent = text;
      }
    };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', ensureOverlay);
    } else {
      ensureOverlay();
    }
  }, { mobileMode: isMobile });
}

async function setGuideBadge(page, text) {
  await page.evaluate((label) => {
    window.__guideSetBadge?.(label);
  }, text);
}

async function smoothScrollTo(page, targetY, durationMs = 1100) {
  await page.evaluate(
    ({ y, duration }) =>
      new Promise((resolve) => {
        const startY = window.scrollY;
        const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        const clampedY = Math.min(maxY, Math.max(0, y));
        const delta = clampedY - startY;
        if (Math.abs(delta) < 2) {
          resolve();
          return;
        }
        const startTime = performance.now();
        const easeInOutCubic = (t) =>
          t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

        const step = (now) => {
          const elapsed = now - startTime;
          const progress = Math.min(1, elapsed / duration);
          window.scrollTo(0, startY + delta * easeInOutCubic(progress));
          if (progress < 1) {
            requestAnimationFrame(step);
          } else {
            resolve();
          }
        };
        requestAnimationFrame(step);
      }),
    { y: targetY, duration: durationMs },
  );
}

async function smoothScrollToLocator(page, locator, topPadding = 120) {
  const box = await locator.boundingBox();
  if (!box) return;
  const viewportHeight = page.viewportSize()?.height ?? 720;
  if (box.y >= topPadding && box.y + box.height <= viewportHeight - 60) {
    return;
  }
  const currentScroll = await page.evaluate(() => window.scrollY);
  const targetY = Math.max(0, currentScroll + box.y - topPadding);
  await smoothScrollTo(page, targetY, 900);
}

async function highlightAndClick(page, locator, options = {}) {
  const { pauseBefore = 550, pauseAfter = 800 } = options;
  await locator.waitFor({ state: 'visible', timeout: 10000 });
  await smoothScrollToLocator(page, locator);
  await page.waitForTimeout(180);

  const box = await locator.boundingBox();
  if (!box) {
    await locator.click();
    return;
  }

  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;

  await page.evaluate(({ cx, cy }) => window.__guideMoveCursor?.(cx, cy), { cx: x, cy: y });
  await page.mouse.move(x, y, { steps: 16 });
  await page.waitForTimeout(pauseBefore);

  await page.evaluate(({ cx, cy }) => window.__guideClickRipple?.(cx, cy), { cx: x, cy: y });
  await page.waitForTimeout(140);
  await locator.click();
  await page.waitForTimeout(pauseAfter);
}

async function highlightAndType(page, locator, text) {
  await highlightAndClick(page, locator, { pauseBefore: 400, pauseAfter: 250 });
  await locator.fill('');
  await locator.type(text, { delay: 45 });
  await page.waitForTimeout(350);
}

async function highlightLocator(page, locator, pauseMs = 1800) {
  await locator.waitFor({ state: 'visible', timeout: 10000 });
  await smoothScrollToLocator(page, locator);
  await page.waitForTimeout(160);
  const box = await locator.boundingBox();
  if (!box) return;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.evaluate(({ cx, cy }) => window.__guideMoveCursor?.(cx, cy), { cx: x, cy: y });
  await page.mouse.move(x, y, { steps: 14 });
  await page.waitForTimeout(pauseMs);
}

async function runWalkthrough(browser, mode) {
  const isMobile = mode === 'mobile';
  const viewport = isMobile ? { width: 390, height: 844 } : { width: 1280, height: 720 };
  const tempVideoDir = fs.mkdtempSync(path.join(os.tmpdir(), `mahbere-guide-${mode}-`));

  const context = await browser.newContext({
    viewport,
    serviceWorkers: 'block',
    recordVideo: { dir: tempVideoDir, size: viewport },
    ...(isMobile ? { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}),
  });

  await installGuideOverlay(context, isMobile);
  const page = await context.newPage();
  await setupApiRoutes(page);

  console.log(`\n[${mode.toUpperCase()}] Starting walkthrough against ${BASE_URL}...`);

  // 1. Public Home & Install App CTA
  await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
  await page.locator('h1').first().waitFor({ state: 'visible', timeout: 10000 });
  if (isMobile) {
    await page.evaluate(() => {
      const evt = new Event('beforeinstallprompt', { cancelable: true });
      Object.assign(evt, {
        prompt: async () => {},
        userChoice: Promise.resolve({ outcome: 'dismissed' }),
      });
      window.dispatchEvent(evt);
    });
    await page.waitForTimeout(350);
  }
  await setGuideBadge(page, '፩. ቀዳሚ ገጽ እና የመተግበሪያ መጫኛ • Home & Install App');
  await page.evaluate(
    ({ x, y }) => window.__guideMoveCursor?.(x, y),
    { x: viewport.width * 0.5, y: viewport.height * 0.42 },
  );
  await page.waitForTimeout(2600);

  if (isMobile) {
    const heroInstallBtn = page
      .locator('main button:has-text("መተግበሪያውን ጫን"):visible, main button:has-text("Install App"):visible')
      .first();
    if (await heroInstallBtn.isVisible().catch(() => false)) {
      await highlightLocator(page, heroInstallBtn, 2500);
    }
  }

  const pageHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  await smoothScrollTo(page, Math.round(pageHeight * 0.25), 1100);
  await page.waitForTimeout(2800);

  await smoothScrollTo(page, Math.round(pageHeight * 0.42), 1100);
  await page.waitForTimeout(2600);

  await smoothScrollTo(page, 0, 1000);
  await page.waitForTimeout(1200);

  // 2. Dark Mode Toggle
  await setGuideBadge(page, '፪. የጨለማ ገጽታ • Dark Mode Toggle');
  const themeBtn = page
    .locator('header button[aria-label*="ገጽታ"]:visible, header button[aria-label*="mode"]:visible')
    .first();
  await highlightAndClick(page, themeBtn, { pauseBefore: 550, pauseAfter: 2600 });

  await smoothScrollTo(page, Math.round(pageHeight * 0.25), 950);
  await page.waitForTimeout(2600);
  await smoothScrollTo(page, 0, 900);
  await page.waitForTimeout(700);

  // Toggle back to light parchment mode to showcase both themes cleanly
  await highlightAndClick(page, themeBtn, { pauseBefore: 450, pauseAfter: 1800 });

  // 3. Bottom Navigation Tabs & "More" Drawer (on mobile) / Ethiopian Calendar
  if (isMobile) {
    const mobileBottomNav = page.locator(
      'nav[aria-label*="ሞባይል"], nav[aria-label*="Mobile bottom"]',
    );

    await setGuideBadge(page, '፫. ተግባራት እና ዜና • Bottom Navigation Tabs');
    const activitiesTab = mobileBottomNav.locator('a[href="/activities"]:visible').first();
    await highlightAndClick(page, activitiesTab, { pauseBefore: 550, pauseAfter: 2600 });

    const newsTab = mobileBottomNav.locator('a[href="/news"]:visible').first();
    await highlightAndClick(page, newsTab, { pauseBefore: 550, pauseAfter: 2600 });

    await setGuideBadge(page, '፬. ተጨማሪ ዝርዝር • More Drawer & Install App');
    const moreTab = mobileBottomNav.locator('button:visible').first();
    await highlightAndClick(page, moreTab, { pauseBefore: 550, pauseAfter: 2500 });

    const sheetDialog = page.locator('section[role="dialog"]:visible').first();
    const sheetContactLink = sheetDialog.locator('a[href="/contact"]:visible').first();
    if (await sheetContactLink.isVisible().catch(() => false)) {
      await highlightLocator(page, sheetContactLink, 1500);
    }
    const sheetInstallBtn = sheetDialog
      .locator('button:has-text("መተግበሪያውን ጫን"):visible, button:has-text("Install App"):visible')
      .first();
    if (await sheetInstallBtn.isVisible().catch(() => false)) {
      await highlightLocator(page, sheetInstallBtn, 1600);
    }

    await setGuideBadge(page, '፭. የኢትዮጵያ ዘመን አቆጣጠር • 13-Month Calendar');
    const sheetCalendarLink = sheetDialog.locator('a[href="/daily-calendar"]:visible').first();
    await highlightAndClick(page, sheetCalendarLink, { pauseBefore: 550, pauseAfter: 2600 });
  } else {
    await setGuideBadge(page, '፫. የኢትዮጵያ ዘመን አቆጣጠር • Ethiopian Calendar');
    const calendarLink = page
      .locator('main a[href="/daily-calendar"]:visible, footer a[href="/daily-calendar"]:visible')
      .first();
    await highlightAndClick(page, calendarLink, { pauseBefore: 550, pauseAfter: 2500 });
  }

  await page.locator('h1').first().waitFor({ state: 'visible', timeout: 10000 });
  await page.waitForTimeout(1600);

  // Toggle Ge'ez numerals on the calendar grid
  const geezBtn = page
    .locator('main button:has-text("ግዕዝ"):visible, main button:has-text("Ge\'ez"):visible')
    .first();
  if (await geezBtn.isVisible().catch(() => false)) {
    await highlightAndClick(page, geezBtn, { pauseBefore: 550, pauseAfter: 2500 });
  }

  // Click the 17th day (Saint Stephen Patron Feast)
  const day17Btn = page
    .locator('div.grid.grid-cols-7 button:visible')
    .filter({ hasText: /^(17|፲፯)/ })
    .first();
  if (await day17Btn.isVisible().catch(() => false)) {
    await highlightAndClick(page, day17Btn, { pauseBefore: 550, pauseAfter: 2500 });
  }

  // Scroll down to Daily Commemoration, Misbak & Synaxarium
  const calHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  await smoothScrollTo(page, Math.round(calHeight * 0.54), 1100);
  await page.waitForTimeout(2800);

  // Member Portal & Telegram Link Section
  await setGuideBadge(
    page,
    isMobile
      ? '፮. የአባላት ፖርታል • Member Portal Login'
      : '፬. የአባላት መግቢያ • Deacon Portal Preview',
  );
  if (isMobile) {
    const portalTab = page
      .locator(
        'nav[aria-label*="ሞባይል"] a[href="/portal/login"]:visible, nav[aria-label*="Mobile bottom"] a[href="/portal/login"]:visible',
      )
      .first();
    await highlightAndClick(page, portalTab, { pauseBefore: 550, pauseAfter: 2500 });
  } else {
    await page.goto(`${BASE_URL}/portal/login`, { waitUntil: 'networkidle' });
    await setGuideBadge(page, '፬. የአባላት መግቢያ • Deacon Portal Preview');
    await page.waitForTimeout(2500);
  }

  const emailInput = page.locator('input[type="email"]:visible').first();
  const passwordInput = page.locator('input[type="password"]:visible').first();
  const submitBtn = page.locator('button[type="submit"]:visible').first();

  await highlightAndType(page, emailInput, DEMO_EMAIL);
  await highlightAndType(page, passwordInput, DEMO_PASSWORD);
  await highlightAndClick(page, submitBtn, { pauseBefore: 550, pauseAfter: 2600 });

  // Telegram Link Section
  await setGuideBadge(
    page,
    isMobile
      ? '፯. የቴሌግራም ማገናኛ • Telegram /link Flow'
      : '፭. የቴሌግራም ቦት ማገናኛ • Telegram Link Section',
  );
  const linkTelegramPromptBtn = page.locator('section a[href="/dashboard/telegram"]:visible').first();
  await linkTelegramPromptBtn.waitFor({ state: 'visible', timeout: 10000 });
  await page.waitForTimeout(1800);
  await highlightAndClick(page, linkTelegramPromptBtn, { pauseBefore: 550, pauseAfter: 2600 });

  const generateCodeBtn = page
    .locator('section button:has-text("የማገናኛ ኮድ ፍጠር"):visible, section button:has-text("Generate Single-Use Code"):visible')
    .first();
  await highlightAndClick(page, generateCodeBtn, { pauseBefore: 550, pauseAfter: 1400 });

  const tgHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  await smoothScrollTo(page, Math.max(0, tgHeight - viewport.height), 900);
  await page.waitForTimeout(3000);

  const videoHandle = page.video();
  await context.close();

  const recordedPath = await videoHandle?.path();
  if (!recordedPath || !fs.existsSync(recordedPath)) {
    throw new Error(`Playwright did not produce a recorded video file for ${mode}.`);
  }

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  const destination = isMobile ? MOBILE_VIDEO_PATH : DESKTOP_VIDEO_PATH;
  fs.copyFileSync(recordedPath, destination);
  fs.rmSync(tempVideoDir, { recursive: true, force: true });

  const sizeKb = Math.round(fs.statSync(destination).size / 1024);
  console.log(`[${mode.toUpperCase()}] Saved video (${sizeKb} KB) -> ${destination}`);
}

async function main() {
  if (!DEMO_EMAIL || !DEMO_PASSWORD) {
    throw new Error(
      'Missing GUIDE_DEMO_EMAIL or GUIDE_DEMO_PASSWORD in .env (see .env.example).',
    );
  }
  await ensurePreviewReachable();
  const browser = await launchHeadlessBrowser();
  try {
    await runWalkthrough(browser, 'desktop');
    await runWalkthrough(browser, 'mobile');
  } finally {
    await browser.close();
  }
  console.log('\nWalkthrough recording complete!');
}

main().catch((err) => {
  console.error('Walkthrough recording failed:', err);
  process.exit(1);
});
