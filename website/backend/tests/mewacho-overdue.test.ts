import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { getCurrentEthiopianDateInAddisAbaba } from '@mahbere/shared';

const mockUserFindUnique = vi.fn();
const mockUserFindMany = vi.fn();
const mockCommitteeFindFirst = vi.fn();
const mockSystemSettingFindMany = vi.fn();
const mockSystemSettingUpsert = vi.fn();
const mockMewachoFindMany = vi.fn();
const mockNotificationFindMany = vi.fn();
const mockNotificationCreateMany = vi.fn();
const mockNotificationLogFindMany = vi.fn();
const mockNotificationLogCreateMany = vi.fn();
const mockZikrFindMany = vi.fn();
const mockSystemSettingFindUnique = vi.fn();
const mockAuditCreate = vi.fn();

const mockTx = {
  systemSetting: {
    upsert: mockSystemSettingUpsert,
  },
  notification: {
    createMany: mockNotificationCreateMany,
  },
  notificationLog: {
    createMany: mockNotificationLogCreateMany,
  },
  auditLog: {
    create: mockAuditCreate,
  },
};

const mockTransaction = vi.fn((cb: (tx: typeof mockTx) => Promise<unknown>) =>
  cb(mockTx),
);

vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    user: {
      findUnique: mockUserFindUnique,
      findMany: mockUserFindMany,
    },
    yearlyCommitteeAssignment: {
      findFirst: mockCommitteeFindFirst,
    },
    systemSetting: {
      findMany: mockSystemSettingFindMany,
      findUnique: mockSystemSettingFindUnique,
      upsert: mockSystemSettingUpsert,
    },
    mewachoContribution: {
      findMany: mockMewachoFindMany,
    },
    notification: {
      findMany: mockNotificationFindMany,
      createMany: mockNotificationCreateMany,
    },
    notificationLog: {
      findMany: mockNotificationLogFindMany,
      createMany: mockNotificationLogCreateMany,
    },
    zikrTeraEvent: {
      findMany: mockZikrFindMany,
    },
    auditLog: {
      create: mockAuditCreate,
    },
    $transaction: mockTransaction,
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
  mockTransaction.mockImplementation((cb: (tx: typeof mockTx) => Promise<unknown>) =>
    cb(mockTx),
  );
});

describe('Mewacho Overdue Payment Detection, Settings & Notifications', () => {
  const currentEthYear = getCurrentEthiopianDateInAddisAbaba().year;
  const adminId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const controllerId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const paidDeaconId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  const pendingDeaconId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
  const unpaidLinkedId = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
  const unpaidUnlinkedId = 'ffffffff-ffff-4fff-8fff-ffffffffffff';

  const activeRoster = [
    {
      id: paidDeaconId,
      fullName: 'Dn. Dawit',
      fullNameAm: 'ዲ/ን ዳዊት',
      title: 'Dn.',
      titleAm: 'ዲ/ን',
      role: 'DEACON',
      email: 'dawit@mahbere.org',
      phone: '+251911000001',
      telegramNotificationsEnabled: true,
      telegramLink: { isActive: true, chatId: '1001' },
    },
    {
      id: pendingDeaconId,
      fullName: 'Dn. Yohannes',
      fullNameAm: 'ዲ/ን ዮሐንስ',
      title: 'Dn.',
      titleAm: 'ዲ/ን',
      role: 'DEACON',
      email: 'yohannes@mahbere.org',
      phone: '+251911000002',
      telegramNotificationsEnabled: true,
      telegramLink: { isActive: true, chatId: '1002' },
    },
    {
      id: unpaidLinkedId,
      fullName: 'Dn. Temesgen Abebe',
      fullNameAm: 'ዲ/ን ተመስገን አበበ',
      title: 'Dn.',
      titleAm: 'ዲ/ን',
      role: 'DEACON',
      email: 'temesgen@mahbere.org',
      phone: '+251911000003',
      telegramNotificationsEnabled: true,
      telegramLink: { isActive: true, chatId: '1003' },
    },
    {
      id: unpaidUnlinkedId,
      fullName: 'Dn. Samuel',
      fullNameAm: 'ዲ/ን ሳሙኤል',
      title: 'Dn.',
      titleAm: 'ዲ/ን',
      role: 'DEACON',
      email: 'samuel@mahbere.org',
      phone: null,
      telegramNotificationsEnabled: true,
      telegramLink: null,
    },
  ];

  it('excludes VERIFIED and PENDING_VERIFICATION members, notifies unpaid members & Admin/Finance Controller idempotently, and queues Amharic Telegram messages', async () => {
    const { checkOverdueMewachoPayments } = await import(
      '../src/services/mewachoOverdue.service.js'
    );
    const { getPendingTelegramDispatches } = await import(
      '../src/services/telegram.service.js'
    );

    const testDate = { year: 2019, month: 3, day: 20 }; // Hidar 20 (> due day 17)

    // First run mocks
    mockSystemSettingFindMany
      .mockResolvedValueOnce([
        { key: 'mewachoDueEthiopianDay', value: 17 },
        { key: 'mewachoMonthlyAmountEtb', value: 250 },
        { key: 'mewachoReminderEnabled', value: true },
      ])
      .mockResolvedValueOnce([
        { key: 'mewachoDueEthiopianDay', value: 17 },
        { key: 'mewachoMonthlyAmountEtb', value: 250 },
        { key: 'mewachoReminderEnabled', value: true },
      ]);
    mockUserFindMany
      .mockResolvedValueOnce(activeRoster) // activeMembers inside getUnpaidMewachoReport
      .mockResolvedValueOnce([
        // Admin + Active Yearly FINANCE_CONTROLLER
        {
          id: adminId,
          telegramNotificationsEnabled: true,
          telegramLink: { isActive: true },
        },
        {
          id: controllerId,
          telegramNotificationsEnabled: true,
          telegramLink: { isActive: true },
        },
      ]);
    mockMewachoFindMany.mockResolvedValueOnce([
      { deaconId: paidDeaconId, status: 'VERIFIED' },
      { deaconId: pendingDeaconId, status: 'PENDING_VERIFICATION' },
    ]);
    mockNotificationFindMany
      .mockResolvedValueOnce([]) // recentReminders in report
      .mockResolvedValueOnce([]) // existingMemberNotifs
      .mockResolvedValueOnce([]); // existingLeaderNotifs
    mockNotificationCreateMany
      .mockResolvedValueOnce({ count: 2 }) // 2 unpaid members
      .mockResolvedValueOnce({ count: 2 }); // admin + controller

    const firstRun = await checkOverdueMewachoPayments({
      currentEthiopianDate: testDate,
    });

    expect(firstRun.unpaidCount).toBe(2);
    expect(firstRun.memberNotificationsCreated).toBe(2);
    expect(firstRun.leaderNotificationsCreated).toBe(2);
    expect(firstRun.skippedUnlinkedCount).toBe(1);

    const memberNotifCall = mockNotificationCreateMany.mock.calls[0]![0].data;
    expect(memberNotifCall).toHaveLength(2);
    const notifiedIds = memberNotifCall.map((r: { userId: string }) => r.userId);
    expect(notifiedIds).toContain(unpaidLinkedId);
    expect(notifiedIds).toContain(unpaidUnlinkedId);
    expect(notifiedIds).not.toContain(paidDeaconId);
    expect(notifiedIds).not.toContain(pendingDeaconId);

    expect(memberNotifCall[0].dedupeKey).toBe(
      `MEWACHO_OVERDUE_2019_3_${unpaidLinkedId}`,
    );
    expect(memberNotifCall[0].bodyAm).toContain('ውድ ዲ/ን ተመስገን አበበ');
    expect(memberNotifCall[0].bodyAm).toContain('በቴሌብር');

    const leaderNotifCall = mockNotificationCreateMany.mock.calls[1]![0].data;
    expect(leaderNotifCall).toHaveLength(2);
    expect(leaderNotifCall[0].dedupeKey).toBe(
      `MEWACHO_OVERDUE_SUMMARY_2019_3_${adminId}`,
    );
    expect(leaderNotifCall[1].dedupeKey).toBe(
      `MEWACHO_OVERDUE_SUMMARY_2019_3_${controllerId}`,
    );

    // Queued Telegram messages include unpaid linked member + Admin/Controller summary in Amharic
    // getPendingTelegramDispatches() invokes runScheduledZikrTeraReminderJob() first, then queries confirmedEvents & recent SYSTEM notifs
    mockZikrFindMany.mockResolvedValue([]);
    mockSystemSettingFindUnique.mockResolvedValue({ value: [3, 1] });
    mockUserFindMany.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
    mockNotificationFindMany.mockResolvedValueOnce([
      {
        id: 'notif-unpaid-1',
        userId: unpaidLinkedId,
        dedupeKey: `MEWACHO_OVERDUE_2019_3_${unpaidLinkedId}`,
        titleAm: memberNotifCall[0].titleAm,
        bodyAm: memberNotifCall[0].bodyAm,
        user: { telegramLink: { chatId: '1003' } },
      },
      {
        id: 'notif-leader-1',
        userId: controllerId,
        dedupeKey: `MEWACHO_OVERDUE_SUMMARY_2019_3_${controllerId}`,
        titleAm: leaderNotifCall[1].titleAm,
        bodyAm: leaderNotifCall[1].bodyAm,
        user: { telegramLink: { chatId: '2001' } },
      },
    ]);
    mockNotificationLogFindMany.mockResolvedValueOnce([]);

    const dispatches = await getPendingTelegramDispatches();
    expect(dispatches).toHaveLength(2);
    expect(dispatches[0]!.userId).toBe(unpaidLinkedId);
    expect(dispatches[0]!.customMessageAm).toContain('ውድ ዲ/ን ተመስገን አበበ');
    expect(dispatches[1]!.userId).toBe(controllerId);
    expect(dispatches[1]!.customMessageAm).toContain('2 የማኅበሩ አባላት');

    // Second run on consecutive day: same dedupeKeys already exist -> zero new notifications created
    mockNotificationCreateMany.mockClear();
    mockUserFindMany.mockReset();
    mockSystemSettingFindMany
      .mockResolvedValueOnce([
        { key: 'mewachoDueEthiopianDay', value: 17 },
        { key: 'mewachoMonthlyAmountEtb', value: 250 },
        { key: 'mewachoReminderEnabled', value: true },
      ])
      .mockResolvedValueOnce([
        { key: 'mewachoDueEthiopianDay', value: 17 },
        { key: 'mewachoMonthlyAmountEtb', value: 250 },
        { key: 'mewachoReminderEnabled', value: true },
      ]);
    mockUserFindMany
      .mockResolvedValueOnce(activeRoster)
      .mockResolvedValueOnce([
        {
          id: adminId,
          telegramNotificationsEnabled: true,
          telegramLink: { isActive: true },
        },
        {
          id: controllerId,
          telegramNotificationsEnabled: true,
          telegramLink: { isActive: true },
        },
      ]);
    mockMewachoFindMany.mockResolvedValueOnce([
      { deaconId: paidDeaconId, status: 'VERIFIED' },
      { deaconId: pendingDeaconId, status: 'PENDING_VERIFICATION' },
    ]);
    mockNotificationFindMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ userId: unpaidLinkedId }, { userId: unpaidUnlinkedId }])
      .mockResolvedValueOnce([{ userId: adminId }, { userId: controllerId }]);

    const secondRun = await checkOverdueMewachoPayments({
      currentEthiopianDate: { year: 2019, month: 3, day: 21 },
    });

    expect(secondRun.memberNotificationsCreated).toBe(0);
    expect(secondRun.leaderNotificationsCreated).toBe(0);
    expect(mockNotificationCreateMany).not.toHaveBeenCalled();
  });

  it('allows ADMIN and active FINANCE_CONTROLLER to inspect unpaid members & send manual reminders, while blocking regular DEACON with 403', async () => {
    const { signAccessToken } = await import('../src/lib/crypto.js');
    const { createApp } = await import('../src/app.js');
    const app = createApp();

    // 1. Regular DEACON blocked with 403 Forbidden
    const deaconToken = signAccessToken({
      sub: unpaidLinkedId,
      role: 'DEACON',
      status: 'APPROVED',
    });
    mockUserFindUnique.mockResolvedValueOnce({
      id: unpaidLinkedId,
      email: 'temesgen@mahbere.org',
      fullName: 'Dn. Temesgen Abebe',
      fullNameAm: 'ዲ/ን ተመስገን አበበ',
      role: 'DEACON',
      status: 'APPROVED',
    });
    mockCommitteeFindFirst.mockResolvedValueOnce(null);

    const deaconUnpaidRes = await request(app)
      .get('/api/admin/finance/unpaid')
      .set('Authorization', `Bearer ${deaconToken}`);
    expect(deaconUnpaidRes.status).toBe(403);

    mockUserFindUnique.mockResolvedValueOnce({
      id: unpaidLinkedId,
      email: 'temesgen@mahbere.org',
      fullName: 'Dn. Temesgen Abebe',
      fullNameAm: 'ዲ/ን ተመስገን አበበ',
      role: 'DEACON',
      status: 'APPROVED',
    });
    mockCommitteeFindFirst.mockResolvedValueOnce(null);

    const deaconSendRes = await request(app)
      .post('/api/admin/finance/reminders/send')
      .set('Authorization', `Bearer ${deaconToken}`)
      .send({});
    expect(deaconSendRes.status).toBe(403);

    // 2. Active FINANCE_CONTROLLER allowed -> 200 OK on unpaid list & manual reminder send
    const controllerToken = signAccessToken({
      sub: controllerId,
      role: 'DEACON',
      status: 'APPROVED',
    });

    mockUserFindUnique.mockResolvedValueOnce({
      id: controllerId,
      email: 'controller@mahbere.org',
      fullName: 'Dn. Finance',
      fullNameAm: 'ዲ/ን ፋይናንስ',
      role: 'DEACON',
      status: 'APPROVED',
    });
    mockCommitteeFindFirst.mockResolvedValueOnce({ id: 'term-1' });
    mockSystemSettingFindMany.mockResolvedValueOnce([
      { key: 'mewachoDueEthiopianDay', value: 17 },
      { key: 'mewachoMonthlyAmountEtb', value: 300 },
      { key: 'mewachoReminderEnabled', value: true },
    ]);
    mockUserFindMany.mockResolvedValueOnce(activeRoster);
    mockMewachoFindMany.mockResolvedValueOnce([
      { deaconId: paidDeaconId, status: 'VERIFIED' },
      { deaconId: pendingDeaconId, status: 'PENDING_VERIFICATION' },
    ]);
    mockNotificationFindMany.mockResolvedValueOnce([]);

    const controllerUnpaidRes = await request(app)
      .get(`/api/admin/finance/unpaid?ethiopianYear=${currentEthYear}&ethiopianMonth=3`)
      .set('Authorization', `Bearer ${controllerToken}`);

    expect(controllerUnpaidRes.status).toBe(200);
    expect(controllerUnpaidRes.body.unpaidCount).toBe(2);
    expect(controllerUnpaidRes.body.monthlyAmountEtb).toBe(300);

    // Trigger manual reminders as ADMIN -> 200 OK
    const adminToken = signAccessToken({
      sub: adminId,
      role: 'ADMIN',
      status: 'APPROVED',
    });
    mockUserFindUnique.mockResolvedValueOnce({
      id: adminId,
      email: 'admin@mahbere.org',
      fullName: 'Mahbere Administrator',
      fullNameAm: 'የማኅበሩ አስተዳዳሪ',
      role: 'ADMIN',
      status: 'APPROVED',
    });
    mockSystemSettingFindMany.mockResolvedValueOnce([]);
    mockUserFindMany.mockResolvedValueOnce(activeRoster);
    mockMewachoFindMany.mockResolvedValueOnce([
      { deaconId: paidDeaconId, status: 'VERIFIED' },
      { deaconId: pendingDeaconId, status: 'PENDING_VERIFICATION' },
    ]);
    mockNotificationFindMany.mockResolvedValueOnce([]);
    mockNotificationCreateMany.mockResolvedValueOnce({ count: 2 });
    mockNotificationLogCreateMany.mockResolvedValueOnce({ count: 1 });
    mockAuditCreate.mockResolvedValueOnce({});

    const sendRes = await request(app)
      .post('/api/admin/finance/reminders/send')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ethiopianYear: currentEthYear, ethiopianMonth: 3 });

    expect(sendRes.status).toBe(200);
    expect(sendRes.body.targetCount).toBe(2);
    expect(sendRes.body.createdInAppCount).toBe(2);
    expect(sendRes.body.linkedTelegramTargets).toBe(1);
    expect(sendRes.body.skippedUnlinkedCount).toBe(1);
  });
});
