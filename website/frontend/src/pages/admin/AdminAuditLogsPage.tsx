import { useEffect, useState } from 'react';
import { ScrollText } from 'lucide-react';
import {
  formatDeaconName,
  formatIsoToEthiopian,
  formatRoleLabel,
} from '@mahbere/shared';
import { useLanguage } from '../../i18n/LanguageContext';
import { adminApi, type AuditLogDto } from '../../lib/api';

export function AdminAuditLogsPage() {
  const { lang, t } = useLanguage();
  const [logs, setLogs] = useState<AuditLogDto[]>([]);

  useEffect(() => {
    adminApi.getAuditLogs(100).then((res) => setLogs(res.logs));
  }, []);

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-burgundy-900 to-burgundy-950 p-5 text-parchment-50 shadow-md flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-sacredGold-400">
          <ScrollText className="h-6 w-6" />
        </div>
        <div>
          <h1 className="font-serif text-xl sm:text-3xl font-bold">
            {t('Immutable System Audit Logs', 'የስርዓት ድርጊቶች መዝገብ')}
          </h1>
          <p className="text-xs text-parchment-200/85 mt-0.5">
            {t(
              'Security, approval, financial & content activity history',
              'የደህንነት፣ የማጽደቂያ፣ የፋይናንስ እና የይዘት ለውጥ መዝገቦች',
            )}
          </p>
        </div>
      </div>

      <div className="sm:hidden space-y-2.5">
        {logs.map((log) => (
          <div
            key={log.id}
            className="rounded-xl border border-parchment-300 bg-parchment-50 p-3.5 text-xs space-y-1 shadow-sm"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-burgundy-900 break-words">
                {log.action}
              </span>
              <span className="text-[11px] text-ink-700 shrink-0">
                {formatIsoToEthiopian(log.createdAt, lang)}
              </span>
            </div>
            <p className="text-ink-800">
              {log.actor
                ? `${formatDeaconName(log.actor.fullName, null, { role: log.actor.role, lang })} (${formatRoleLabel(log.actor.role, lang)})`
                : t('System', 'ሲስተም')}
            </p>
            <p className="text-ink-700">
              {log.targetEntity} ({log.targetId.slice(0, 8)}…)
            </p>
            {Boolean(log.metadata) && (
              <p className="font-mono text-[11px] text-ink-700 break-all">
                {JSON.stringify(log.metadata)}
              </p>
            )}
          </div>
        ))}
      </div>

      <div className="hidden sm:block rounded-2xl border border-parchment-300 bg-parchment-50 p-6 shadow-sm overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-parchment-300 text-xs uppercase text-ink-700">
              <th className="py-2">{t('Timestamp', 'ሰዓት')}</th>
              <th className="py-2">{t('Actor', 'ፈጻሚ')}</th>
              <th className="py-2">{t('Action', 'ድርጊት')}</th>
              <th className="py-2">{t('Target', 'ዒላማ')}</th>
              <th className="py-2">{t('Metadata', 'ዝርዝር መረጃ')}</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((log) => (
              <tr key={log.id} className="border-b border-parchment-200 last:border-0">
                <td className="py-2.5 whitespace-nowrap">
                  {formatIsoToEthiopian(log.createdAt, lang)}
                </td>
                <td className="py-2.5">
                  {log.actor
                    ? `${formatDeaconName(log.actor.fullName, null, { role: log.actor.role, lang })} (${formatRoleLabel(log.actor.role, lang)})`
                    : t('System', 'ሲስተም')}
                </td>
                <td className="py-2.5 font-semibold text-burgundy-900">
                  {log.action}
                </td>
                <td className="py-2.5">
                  {log.targetEntity} ({log.targetId.slice(0, 8)}…)
                </td>
                <td className="py-2.5 font-mono text-xs text-ink-700 break-all">
                  {log.metadata ? JSON.stringify(log.metadata) : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
