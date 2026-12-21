import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { PageHeader } from '../components/ui/PageHeader';
import { Spinner } from '../components/ui/Spinner';
import { useAuth } from '../context/AuthContext';
import { useMeta } from '../context/MetaContext';
import { useToast } from '../context/ToastContext';
import { useI18n } from '../i18n';
import { api } from '../lib/api';
import { auditDetail, auditLabel } from '../lib/auditLabels';
import { describeError } from '../lib/errorText';
import { formatDateTime, formatNumber } from '../lib/format';
import type { AdminOverview, AdminUser, AuditEntry, Plan } from '../lib/types';

type Tab = 'overview' | 'plans' | 'providers' | 'users' | 'audit';

export function AdminPage() {
  const { t, locale } = useI18n();
  const { user, loading: authLoading } = useAuth();
  const { refresh: refreshMeta } = useMeta();
  const { toast } = useToast();
  const [tab, setTab] = useState<Tab>('overview');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingPlans, setSavingPlans] = useState(false);
  const [testing, setTesting] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [overviewData, plansData, usersData, auditData] = await Promise.all([
        api.adminOverview(),
        api.adminPlans(),
        api.adminUsers(),
        api.adminAudit(100),
      ]);
      setOverview(overviewData);
      setPlans(plansData.plans);
      setUsers(usersData.users);
      setAudit(auditData.entries);
    } catch (error) {
      toast(describeError(error, t), 'error');
    } finally {
      setLoading(false);
    }
  }, [t, toast]);

  useEffect(() => {
    if (user?.role === 'admin') void load();
  }, [user, load]);

  if (authLoading) {
    return (
      <div className="page center">
        <Spinner size={26} />
      </div>
    );
  }

  if (!user || user.role !== 'admin') {
    return (
      <div className="page">
        <Card className="empty-card">
          <Icon name="lock" size={26} />
          <h1>{t('admin.accessDenied')}</h1>
          <p className="muted">{t('admin.accessDeniedLead')}</p>
          <div className="settings-actions center-actions">
            <Link to="/login" className="btn btn-primary">
              {t('common.signIn')}
            </Link>
            <Link to="/app" className="btn btn-ghost">
              {t('nav.openApp')}
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  async function savePlans() {
    setSavingPlans(true);
    try {
      const result = await api.adminSavePlans(plans);
      setPlans(result.plans);
      toast(t('admin.plansSaved'), 'success');
      await refreshMeta();
      await load();
    } catch (error) {
      toast(describeError(error, t), 'error');
    } finally {
      setSavingPlans(false);
    }
  }

  async function testProvider(id: string) {
    setTesting(id);
    try {
      const result = await api.testProvider(id);
      toast(t('admin.providerTested', { ms: result.latencyMs }), 'success');
      await load();
    } catch (error) {
      toast(describeError(error, t), 'error');
      await load();
    } finally {
      setTesting(null);
    }
  }

  async function changeUserPlan(userId: string, planId: string) {
    try {
      await api.adminSetPlan(userId, planId);
      setUsers((previous) => previous.map((item) => (item.id === userId ? { ...item, planId } : item)));
      toast(t('settings.saved'), 'success');
    } catch (error) {
      toast(describeError(error, t), 'error');
    }
  }

  function updatePlan(index: number, next: Plan) {
    setPlans((previous) => previous.map((plan, position) => (position === index ? next : plan)));
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'overview', label: t('admin.overview') },
    { id: 'plans', label: t('admin.plans') },
    { id: 'providers', label: t('admin.providers') },
    { id: 'users', label: t('admin.users') },
    { id: 'audit', label: t('admin.audit') },
  ];

  return (
    <div className="page">
      <PageHeader title={t('admin.title')} lead={t('admin.lead')} eyebrow={t('nav.admin')} />

      <div className="tabs" role="tablist" aria-label={t('admin.title')}>
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={`tab ${tab === item.id ? 'is-active' : ''}`}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="center">
          <Spinner size={26} />
        </div>
      ) : null}

      {tab === 'overview' && overview ? (
        <div className="admin-overview">
          <div className="stat-grid">
            <div className="stat">
              <span>{t('admin.usersCount')}</span>
              <strong>{formatNumber(overview.users, locale)}</strong>
            </div>
            <div className="stat">
              <span>{t('admin.messages24h')}</span>
              <strong>{formatNumber(overview.messages24h, locale)}</strong>
            </div>
            <div className="stat">
              <span>{t('admin.syncRecords')}</span>
              <strong>{formatNumber(overview.syncRecords, locale)}</strong>
            </div>
            <div className="stat">
              <span>{t('admin.providers')}</span>
              <strong>{overview.providers.filter((provider) => provider.configured).length}</strong>
            </div>
          </div>

          <div className="status-row">
            <Badge tone={overview.billing.enabled ? 'brand' : 'muted'}>
              {overview.billing.enabled ? t('admin.billingEnabled') : t('admin.billingDisabled')}
            </Badge>
            <Badge tone={overview.search.enabled ? 'brand' : 'muted'}>
              {overview.search.enabled ? t('admin.searchEnabled') : t('admin.searchDisabled')}
            </Badge>
          </div>

          <Card>
            <CardHeader title={t('admin.recentAudit')} lead={t('usage.auditNote')} />
            <ul className="audit-list">
              {overview.audit.map((entry) => (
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
          </Card>
        </div>
      ) : null}

      {tab === 'plans' ? (
        <div className="stack">
          <div className="admin-toolbar">
            <p className="hint">{t('admin.priceHint')}</p>
            <Button onClick={savePlans} loading={savingPlans} icon={<Icon name="check" size={16} />}>
              {t('admin.savePlans')}
            </Button>
          </div>
          <div className="admin-plan-grid">
            {plans.map((plan, index) => (
              <Card key={plan.id} className="admin-plan-card">
                <CardHeader title={plan.name[locale] || plan.id} lead={`ID: ${plan.id}`} />
                <div className="admin-fields">
                  <label className="admin-field">
                    <span>{t('admin.planNameAr')}</span>
                    <input
                      className="input"
                      value={plan.name.ar}
                      onChange={(event) => updatePlan(index, { ...plan, name: { ...plan.name, ar: event.target.value } })}
                    />
                  </label>
                  <label className="admin-field">
                    <span>{t('admin.planNameEn')}</span>
                    <input
                      className="input"
                      dir="ltr"
                      value={plan.name.en}
                      onChange={(event) => updatePlan(index, { ...plan, name: { ...plan.name, en: event.target.value } })}
                    />
                  </label>
                  <label className="admin-field admin-field-wide">
                    <span>{t('admin.taglineAr')}</span>
                    <input
                      className="input"
                      value={plan.tagline.ar}
                      onChange={(event) => updatePlan(index, { ...plan, tagline: { ...plan.tagline, ar: event.target.value } })}
                    />
                  </label>
                  <label className="admin-field admin-field-wide">
                    <span>{t('admin.taglineEn')}</span>
                    <input
                      className="input"
                      dir="ltr"
                      value={plan.tagline.en}
                      onChange={(event) => updatePlan(index, { ...plan, tagline: { ...plan.tagline, en: event.target.value } })}
                    />
                  </label>
                  {(
                    [
                      ['messagesPerDay', t('admin.messagesPerDay')],
                      ['comparePerDay', t('admin.comparePerDay')],
                      ['filesPerDay', t('admin.filesPerDay')],
                      ['maxMessageChars', t('admin.maxChars')],
                    ] as const
                  ).map(([field, label]) => (
                    <label key={field} className="admin-field">
                      <span>{label}</span>
                      <input
                        className="input"
                        type="number"
                        min={0}
                        value={plan.limits[field]}
                        onChange={(event) =>
                          updatePlan(index, {
                            ...plan,
                            limits: { ...plan.limits, [field]: Number(event.target.value) || 0 },
                          })
                        }
                      />
                    </label>
                  ))}
                  <label className="admin-field">
                    <span>{t('admin.priceAmount')}</span>
                    <input
                      className="input"
                      type="number"
                      min={0}
                      step="0.01"
                      value={plan.price.amount ?? ''}
                      onChange={(event) =>
                        updatePlan(index, {
                          ...plan,
                          price: {
                            ...plan.price,
                            amount: event.target.value === '' ? null : Number(event.target.value),
                          },
                        })
                      }
                    />
                  </label>
                  <label className="admin-field">
                    <span>{t('admin.priceCurrency')}</span>
                    <input
                      className="input"
                      dir="ltr"
                      maxLength={3}
                      value={plan.price.currency}
                      onChange={(event) =>
                        updatePlan(index, {
                          ...plan,
                          price: { ...plan.price, currency: event.target.value.toUpperCase() },
                        })
                      }
                    />
                  </label>
                  <label className="admin-field admin-field-wide">
                    <span>{t('admin.stripePriceId')}</span>
                    <input
                      className="input"
                      dir="ltr"
                      placeholder="price_..."
                      value={plan.price.stripePriceId ?? ''}
                      onChange={(event) =>
                        updatePlan(index, {
                          ...plan,
                          price: { ...plan.price, stripePriceId: event.target.value || null },
                        })
                      }
                    />
                  </label>
                  <label className="admin-field admin-field-wide">
                    <span>{t('admin.taglineAr')} — features</span>
                    <textarea
                      className="textarea"
                      rows={4}
                      value={plan.features.ar.join('\n')}
                      onChange={(event) =>
                        updatePlan(index, {
                          ...plan,
                          features: { ...plan.features, ar: event.target.value.split('\n').filter(Boolean) },
                        })
                      }
                    />
                  </label>
                  <label className="admin-field admin-field-wide">
                    <span>{t('admin.taglineEn')} — features</span>
                    <textarea
                      className="textarea"
                      dir="ltr"
                      rows={4}
                      value={plan.features.en.join('\n')}
                      onChange={(event) =>
                        updatePlan(index, {
                          ...plan,
                          features: { ...plan.features, en: event.target.value.split('\n').filter(Boolean) },
                        })
                      }
                    />
                  </label>
                </div>
              </Card>
            ))}
          </div>
        </div>
      ) : null}

      {tab === 'providers' ? (
        <Card>
          <CardHeader title={t('admin.providers')} lead={t('admin.providerHint')} />
          <div className="provider-list">
            {(overview?.providers ?? []).map((provider) => (
              <div key={provider.id} className="provider-item">
                <div className="provider-info">
                  <strong>{provider.name}</strong>
                  <small>
                    {provider.envVar ? `${t('admin.envVar')}: ${provider.envVar}` : t('common.demo')}
                  </small>
                  <small>
                    {provider.lastTestedAt
                      ? t('admin.lastTested', { time: formatDateTime(provider.lastTestedAt, locale) })
                      : t('admin.neverTested')}
                  </small>
                </div>
                <div className="provider-badges">
                  <Badge tone={provider.configured ? 'brand' : 'muted'}>
                    {provider.configured ? t('common.configured') : t('common.notConfigured')}
                  </Badge>
                  <Badge tone={provider.verified ? 'brand' : provider.verified === false ? 'danger' : 'warn'}>
                    {provider.verified ? t('common.verified') : t('common.unverified')}
                  </Badge>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  loading={testing === provider.id}
                  disabled={!provider.configured}
                  onClick={() => testProvider(provider.id)}
                  icon={<Icon name="play" size={14} />}
                >
                  {t('admin.providerTest')}
                </Button>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      {tab === 'users' ? (
        <Card>
          <CardHeader title={t('admin.users')} lead={`${formatNumber(users.length, locale)}`} />
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>{t('common.name')}</th>
                  <th>{t('common.email')}</th>
                  <th>{t('admin.userPlan')}</th>
                  <th>{t('admin.messages24h')}</th>
                  <th>{t('common.date')}</th>
                </tr>
              </thead>
              <tbody>
                {users.map((item) => (
                  <tr key={item.id}>
                    <td>
                      {item.name}
                      {item.role === 'admin' ? <Badge tone="gold">{t('common.admin')}</Badge> : null}
                    </td>
                    <td dir="ltr">{item.email}</td>
                    <td>
                      <select
                        className="select select-sm"
                        value={item.planId}
                        onChange={(event) => changeUserPlan(item.id, event.target.value)}
                        aria-label={t('admin.userPlan')}
                      >
                        {plans.map((plan) => (
                          <option key={plan.id} value={plan.id}>
                            {plan.name[locale]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>{formatNumber(item.messages, locale)}</td>
                    <td>{formatDateTime(item.createdAt, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}

      {tab === 'audit' ? (
        <Card>
          <CardHeader title={t('admin.audit')} lead={t('usage.auditNote')} />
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
        </Card>
      ) : null}
    </div>
  );
}
