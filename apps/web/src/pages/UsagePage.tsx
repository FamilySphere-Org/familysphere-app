import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { PageHeader } from '../components/ui/PageHeader';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useI18n } from '../i18n';
import { api } from '../lib/api';
import { auditDetail, auditLabel } from '../lib/auditLabels';
import { formatDateTime, formatNumber, formatRelative } from '../lib/format';
import { getSyncStatus, subscribeSync, type SyncStatus } from '../lib/sync';
import type { AuditEntry, UsageResponse } from '../lib/types';

function Meter({ label, used, limit }: { label: string; used: number; limit: number }) {
  const { locale, t } = useI18n();
  const percent = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const remaining = Math.max(0, limit - used);
  return (
    <div className="usage-meter">
      <div className="usage-meter-head">
        <span>{label}</span>
        <strong>
          {formatNumber(used, locale)} / {formatNumber(limit, locale)}
        </strong>
      </div>
      <div className="meter" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <span className={`meter-bar ${percent >= 90 ? 'is-danger' : percent >= 70 ? 'is-warn' : ''}`} style={{ width: `${percent}%` }} />
      </div>
      <div className="usage-meter-foot">
        <span>{t('usage.remaining')}: {formatNumber(remaining, locale)}</span>
        <span>{percent}%</span>
      </div>
    </div>
  );
}

export function UsagePage() {
  const { t, locale } = useI18n();
  const { user, sync } = useAuth();
  const { toast } = useToast();
  const [usage, setUsage] = useState<UsageResponse | null>(null);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [status, setStatus] = useState<SyncStatus>(() => getSyncStatus());
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .usage(7)
      .then((result) => {
        if (active) setUsage(result);
      })
      .catch(() => undefined);
    if (user) {
      api
        .audit(40)
        .then((result) => {
          if (active) setAudit(result.entries);
        })
        .catch(() => undefined);
    }
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => subscribeSync(setStatus), []);

  const maxMessages = Math.max(1, ...(usage?.series.map((point) => point.messages) ?? [1]));

  async function syncNow() {
    setSyncing(true);
    const result = await sync();
    setSyncing(false);
    toast(result.state === 'synced' ? t('sync.synced') : result.state === 'error' ? t('sync.error') : t('sync.pending', { count: result.pending }), result.state === 'error' ? 'error' : 'success');
  }

  return (
    <div className="page">
      <PageHeader title={t('usage.title')} lead={t('usage.lead')} eyebrow={t('nav.usage')} />

      {!user ? (
        <div className="notice notice-info">
          <Icon name="user" size={18} />
          <div>
            <strong>{t('usage.anonymousNote')}</strong>
            <p>
              <Link to="/login" className="text-link">
                {t('common.signIn')}
              </Link>
            </p>
          </div>
        </div>
      ) : null}

      <div className="usage-grid">
        <Card>
          <CardHeader
            title={t('usage.plan')}
            lead={usage ? usage.plan.name[locale] : '—'}
            actions={
              <Link to="/pricing" className="btn btn-secondary btn-sm">
                {t('usage.upgrade')}
              </Link>
            }
          />
          <div className="usage-meters">
            <Meter
              label={t('usage.messages')}
              used={usage?.usage.messages ?? 0}
              limit={usage?.plan.limits.messagesPerDay ?? 0}
            />
            <Meter
              label={t('usage.compare')}
              used={usage?.usage.compare ?? 0}
              limit={usage?.plan.limits.comparePerDay ?? 0}
            />
            <Meter label={t('usage.files')} used={usage?.usage.files ?? 0} limit={usage?.plan.limits.filesPerDay ?? 0} />
          </div>
          <p className="hint">{t('usage.window')}</p>
        </Card>

        <Card>
          <CardHeader title={t('usage.syncStatus')} lead={user ? t('settings.syncOn') : t('usage.syncOff')} />
          <div className="sync-panel">
            <div className={`sync-state sync-${status.state}`}>
              <span className="status-dot" />
              {status.state === 'syncing'
                ? t('sync.syncing')
                : status.state === 'pending'
                  ? t('sync.pending', { count: status.pending })
                  : status.state === 'offline'
                    ? t('sync.offline')
                    : status.state === 'error'
                      ? t('sync.error')
                      : status.state === 'local'
                        ? t('sync.localOnly')
                        : t('sync.synced')}
            </div>
            <p className="muted">
              {status.lastSyncAt ? t('usage.lastSync', { time: formatRelative(status.lastSyncAt, locale) }) : t('usage.syncNever')}
            </p>
            <Button
              size="sm"
              variant="secondary"
              onClick={syncNow}
              loading={syncing}
              disabled={!user}
              icon={<Icon name="sync" size={15} />}
            >
              {t('usage.syncNow')}
            </Button>
            {!user ? <p className="hint">{t('usage.syncOff')}</p> : null}
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader title={t('usage.series')} lead={t('usage.chartMessages')} />
        <div className="chart" role="img" aria-label={t('usage.series')}>
          {(usage?.series ?? []).map((point) => {
            const date = new Date(point.date);
            const label = new Intl.DateTimeFormat(locale === 'ar' ? 'ar' : 'en-GB', { weekday: 'short' }).format(date);
            return (
              <div key={point.date} className="chart-col">
                <div className="chart-track">
                  <span
                    className="chart-bar"
                    style={{ height: `${Math.max(4, Math.round((point.messages / maxMessages) * 100))}%` }}
                    title={`${point.date}: ${point.messages}`}
                  />
                </div>
                <span className="chart-label">{label}</span>
                <span className="chart-value">{formatNumber(point.messages, locale)}</span>
              </div>
            );
          })}
        </div>
      </Card>

      <Card>
        <CardHeader title={t('usage.audit')} lead={t('usage.auditNote')} />
        {!user ? (
          <p className="muted">{t('usage.noAccount')}</p>
        ) : audit.length === 0 ? (
          <p className="muted">{t('usage.auditEmpty')}</p>
        ) : (
          <ul className="audit-list">
            {audit.map((entry) => (
              <li key={entry.id}>
                <span className="audit-dot" aria-hidden="true" />
                <div className="audit-body">
                  <strong>{auditLabel(entry.kind, locale)}</strong>
                  <small>{auditDetail(entry.kind, entry.detail, locale)}</small>
                </div>
                <time dateTime={entry.createdAt}>{formatDateTime(entry.createdAt, locale)}</time>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
