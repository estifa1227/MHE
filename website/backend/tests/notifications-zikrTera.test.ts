import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const mockUserFindUnique = vi.fn();
const mockUserFindMany = vi.fn();
const mockZikrFindMany = vi.fn();
const mockNotificationFindMany = vi.fn();
const mockNotificationCount = vi.fn();
const mockNotificationFindFirst = vi.fn();
const mockNotificationUpdate = vi.fn();
const mockNotificationUpdateMany = vi.fn();
const mockNotificationDeleteMany = vi.fn();
const mockNotificationCreateMany = vi.fn();
const mockNotificationLogFindMany = vi.fn();
const mockSystemSettingFindUnique = vi.fn();

const mockTx = {
  notification: {
    deleteMany: mockNotificationDeleteMany,
    createMany: mockNotificationCreateMany,
  },
};

vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    user: {
      findUnique: mockUserFindUnique,
      findMany: mockUserFindMany,
    },
    zikrTeraEvent: {
      findMany: mockZikrFindMany,
    },
    notification: {
      findMany: mockNotificationFindMany,
      count: mockNotificationCount,
      findFirst: mockNotificationFindFirst,
      update: mockNotificationUpdate,
      updateMany: mockNotificationUpdateMany,
      createMany: mockNotificationCreateMany,
    },
    notificationLog: {
      findMany: mockNotificationLogFindMany,
    },
    systemSetting: {
      findUnique: mockSystemSettingFindUnique,
    },
    $transaction: vi.fn((cb: (tx: typeof mockTx) => Promise<unknown>) => cb(mockTx)),
    $disconnect: vi.fn(),
  },
}));

beforeAll(() => {
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL =
    'postgresql://test_user:test_pass@localhost:5432/test_db?schema=public';
  process.env.JWT_ACCESS_SECRET = 'test_access_secret_minimum_32_characters_long';
  process.env.JWT_REFRESH_SECRET =
    'test_refresh_secret_minimum_32_characters_long';
  process.env.BOT_INTERNAL_API_KEY =
    'test_bot_internal_api_key_min_32_characters';
  process.env.BOT_HMAC_SECRET = 'test_bot_hmac_secret_minimum_32_characters';
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe('Deacon Zikr Tera Schedule & Dual In-App + Telegram Notifications', () => {
  const d1 = '11111111-1111-4111-8111-111111111111';
  const d2 = '22222222-2222-4222-8222-222222222222';
  const d3 = '33333333-3333-4333-8333-333333333333';
  const d4 = '44444444-4444-4444-8444-444444444444';
  const zikrId = '99999999-9999-4999-8999-999999999999';

  it('returns the 3 assigned deacons with spiritual titles & avatars on GET /api/deacon/zikr-tera', async () => {
    const { signAccessToken } = await import('../src/lib/crypto.js');
    const { createApp } = await import('../src/app.js');
    const app = createApp();

    mockUserFindUnique.mockResolvedValueOnce({
      id: d1,
      email: 'd1@mahbere.org',
      fullName: 'Deacon Dawit',
      fullNameAm: 'ዲያቆን ዳዊት',
      role: 'DEACON',
      status: 'APPROVED',
    });

    mockZikrFindMany.mockResolvedValueOnce([
      {
        id: zikrId,
        ethiopianYear: 2019,
        ethiopianMonth: 4,
        referenceDay: 17,
        scheduledEthiopianDay: 18,
        scheduledGregorianDate: new Date('2026-12-27T00:00:00.000Z'),
        status: 'CONFIRMED',
        notes: null,
        assignments: [
          {
            id: 'a1',
            slotNumber: 1,
            deaconId: d1,
            deacon: {
              id: d1,
              fullName: 'Deacon Dawit',
              fullNameAm: 'ዲያቆን ዳዊት',
              publicTitle: 'Lead Deacon',
              publicTitleAm: 'ዋና ዲያቆን',
              avatarUrl: 'https://example.com/d1.jpg',
            },
          },
          {
            id: 'a2',
            slotNumber: 2,
            deaconId: d2,
            deacon: {
              id: d2,
              fullName: 'Deacon Yohannes',
              fullNameAm: 'ዲያቆን ዮሐንስ',
              publicTitle: 'Choir Deacon',
              publicTitleAm: 'የመዝሙር ዲያቆን',
              avatarUrl: null,
            },
          },
          {
            id: 'a3',
            slotNumber: 3,
            deaconId: d3,
            deacon: {
              id: d3,
              fullName: 'Deacon Samuel',
              fullNameAm: 'ዲያቆን ሳሙኤል',
              publicTitle: null,
              publicTitleAm: null,
              avatarUrl: null,
            },
          },
        ],
      },
    ]);

    const token = signAccessToken({ sub: d1, role: 'DEACON', status: 'APPROVED' });
    const res = await request(app)
      .get('/api/deacon/zikr-tera')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.events).toHaveLength(1);
    expect(res.body.events[0].isCurrentUserAssigned).toBe(true);
    expect(res.body.events[0].assignments).toHaveLength(3);
    expect(res.body.events[0].assignments[0].deacon.publicTitle).toBe('Lead Deacon');
    expect(res.body.events[0].assignments[0].deacon.avatarUrl).toBe(
      'https://example.com/d1.jpg',
    );
    expect(res.body.events[0].coServants).toHaveLength(2);
  });

  it('creates personalized HIGH-priority notifications for the 3 assigned deacons and NORMAL announcements for other members on confirmation', async () => {
    const { createZikrTeraConfirmationNotifications } = await import(
      '../src/services/notification.service.js'
    );

    mockUserFindMany.mockResolvedValueOnce([
      { id: d1 },
      { id: d2 },
      { id: d3 },
      { id: d4 },
    ]);

    const result = await createZikrTeraConfirmationNotifications({
      id: zikrId,
      ethiopianYear: 2019,
      ethiopianMonth: 4,
      scheduledEthiopianDay: 18,
      scheduledGregorianDate: new Date('2026-12-27T00:00:00.000Z'),
      assignments: [
        { deaconId: d1, deacon: { id: d1, fullName: 'Deacon Dawit', fullNameAm: 'ዲያቆን ዳዊት' } },
        { deaconId: d2, deacon: { id: d2, fullName: 'Deacon Yohannes', fullNameAm: 'ዲያቆን ዮሐንስ' } },
        { deaconId: d3, deacon: { id: d3, fullName: 'Deacon Samuel', fullNameAm: 'ዲያቆን ሳሙኤል' } },
      ],
    });

    expect(result.createdCount).toBe(4);
    expect(mockNotificationCreateMany).toHaveBeenCalledTimes(1);
    const createdRows = mockNotificationCreateMany.mock.calls[0]![0].data;

    const assignedNotif = createdRows.find((r: { userId: string }) => r.userId === d1);
    expect(assignedNotif.priority).toBe('HIGH');
    expect(assignedNotif.type).toBe('ZIKR_TERA_ASSIGNMENT');
    expect(assignedNotif.bodyEn).toContain('Dn. Yohannes, Dn. Samuel');
    expect(assignedNotif.bodyAm).toContain('ዲ/ን ዮሐንስ፣ ዲ/ን ሳሙኤል');

    const otherNotif = createdRows.find((r: { userId: string }) => r.userId === d4);
    expect(otherNotif.priority).toBe('NORMAL');
    expect(otherNotif.type).toBe('ZIKR_TERA_ANNOUNCEMENT');
    expect(otherNotif.bodyAm).toContain('እንደምን ቆያቹ ወንድሞች ዲያቆናት');
    expect(otherNotif.bodyAm).toContain('18/04/2019 ዓ.ም');
    expect(otherNotif.bodyAm).toContain('በደ/መ/መ/ካ ግቢ ውስጥ');
    expect(otherNotif.bodyEn).not.toContain('Deacon Dawit');
    expect(otherNotif.bodyEn).not.toContain('Dn. Dawit');
    expect(otherNotif.bodyAm).not.toContain('ዲ/ን ዳዊት');
    expect(otherNotif.bodyAm).not.toContain('ዲ/ን ዮሐንስ');
    expect(otherNotif.bodyAm).not.toContain('ዲ/ን ሳሙኤል');
  });

  it('runs the scheduled Sunday reminder job and deduplicates both in-app and Telegram reminders', async () => {
    const { runScheduledZikrTeraReminderJob } = await import(
      '../src/services/notification.service.js'
    );
    const { getPendingTelegramDispatches } = await import(
      '../src/services/telegram.service.js'
    );

    const threeDaysFromNow = new Date(
      `${new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10)}T00:00:00.000Z`,
    );

    // 1. Scheduled reminder job alone
    mockZikrFindMany.mockResolvedValueOnce([
      {
        id: zikrId,
        ethiopianYear: 2019,
        ethiopianMonth: 4,
        scheduledEthiopianDay: 18,
        scheduledGregorianDate: threeDaysFromNow,
        assignments: [
          { deaconId: d1, deacon: { id: d1, fullName: 'D1', fullNameAm: 'ዲ1' } },
          { deaconId: d2, deacon: { id: d2, fullName: 'D2', fullNameAm: 'ዲ2' } },
          { deaconId: d3, deacon: { id: d3, fullName: 'D3', fullNameAm: 'ዲ3' } },
        ],
      },
    ]);
    mockSystemSettingFindUnique.mockResolvedValueOnce({ value: [3, 1] });
    mockUserFindMany.mockResolvedValueOnce([{ id: d1 }, { id: d4 }]);
    mockNotificationCreateMany.mockResolvedValueOnce({ count: 2 });

    const jobResult = await runScheduledZikrTeraReminderJob();
    expect(jobResult.notificationsCreated).toBe(2);
    expect(mockNotificationCreateMany).toHaveBeenCalledWith(
      expect.objectContaining({ skipDuplicates: true }),
    );

    // 2. Telegram dispatches skips already-SENT D-3 reminder for d1, keeps d4
    mockZikrFindMany
      .mockResolvedValueOnce([]) // inside runScheduledZikrTeraReminderJob
      .mockResolvedValueOnce([
        {
          id: zikrId,
          ethiopianYear: 2019,
          ethiopianMonth: 4,
          scheduledEthiopianDay: 18,
          scheduledGregorianDate: threeDaysFromNow,
          assignments: [
            {
              deacon: {
                id: d1,
                fullName: 'D1',
                fullNameAm: 'ዲ1',
                telegramLink: { chatId: '101', isActive: true },
              },
            },
            {
              deacon: {
                id: d2,
                fullName: 'D2',
                fullNameAm: 'ዲ2',
                telegramLink: null,
              },
            },
            {
              deacon: {
                id: d3,
                fullName: 'D3',
                fullNameAm: 'ዲ3',
                telegramLink: null,
              },
            },
          ],
        },
      ]);
    mockSystemSettingFindUnique
      .mockResolvedValueOnce({ value: [3, 1] })
      .mockResolvedValueOnce({ value: [3, 1] });
    mockUserFindMany
      .mockResolvedValueOnce([]) // inside reminder job
      .mockResolvedValueOnce([
        { id: d1, fullName: 'D1', fullNameAm: 'ዲ1', telegramLink: { chatId: '101' } },
        { id: d4, fullName: 'D4', fullNameAm: 'ዲ4', telegramLink: { chatId: '104' } },
      ]);
    mockNotificationLogFindMany.mockResolvedValueOnce([
      { userId: d1, type: 'ZIKR_TERA_ASSIGNMENT', messagePreview: 'sent' },
      { userId: d1, type: 'ZIKR_TERA_REMINDER', messagePreview: '[D-3] reminder' },
      { userId: d4, type: 'ZIKR_TERA_ANNOUNCEMENT', messagePreview: 'sent' },
    ]);

    const dispatches = await getPendingTelegramDispatches();
    expect(dispatches).toHaveLength(1);
    expect(dispatches[0]).toMatchObject({
      userId: d4,
      type: 'ZIKR_TERA_REMINDER',
      reminderDaysBefore: 3,
    });
  });

  it('allows approved deacons to fetch and mark in-app notifications as read', async () => {
    const { signAccessToken } = await import('../src/lib/crypto.js');
    const { createApp } = await import('../src/app.js');
    const app = createApp();

    const notifId = '55555555-5555-4555-8555-555555555555';
    const token = signAccessToken({ sub: d1, role: 'DEACON', status: 'APPROVED' });

    mockUserFindUnique.mockResolvedValueOnce({
      id: d1,
      email: 'd1@mahbere.org',
      fullName: 'Deacon Dawit',
      fullNameAm: 'ዲያቆን ዳዊት',
      role: 'DEACON',
      status: 'APPROVED',
    });
    mockNotificationFindMany.mockResolvedValueOnce([
      {
        id: notifId,
        userId: d1,
        type: 'ZIKR_TERA_ASSIGNMENT',
        priority: 'HIGH',
        titleEn: 'Assignment',
        titleAm: 'ምደባ',
        bodyEn: 'Body EN',
        bodyAm: 'Body AM',
        isRead: false,
      },
    ]);
    mockNotificationCount.mockResolvedValueOnce(1);

    const listRes = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.unreadCount).toBe(1);
    expect(listRes.body.notifications).toHaveLength(1);

    mockUserFindUnique.mockResolvedValueOnce({
      id: d1,
      email: 'd1@mahbere.org',
      fullName: 'Deacon Dawit',
      fullNameAm: 'ዲያቆን ዳዊት',
      role: 'DEACON',
      status: 'APPROVED',
    });
    mockNotificationFindFirst.mockResolvedValueOnce({
      id: notifId,
      userId: d1,
      readAt: null,
    });
    mockNotificationUpdate.mockResolvedValueOnce({
      id: notifId,
      isRead: true,
    });

    const readRes = await request(app)
      .patch(`/api/notifications/${notifId}/read`)
      .set('Authorization', `Bearer ${token}`);
    expect(readRes.status).toBe(200);
    expect(readRes.body.notification.isRead).toBe(true);
  });
});
