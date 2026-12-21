import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { InstallPrompt } from '../components/InstallPrompt';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { Input } from '../components/ui/Field';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/PageHeader';
import { Segmented } from '../components/ui/Segmented';
import { useAuth } from '../context/AuthContext';
import { useMeta } from '../context/MetaContext';
import { useTheme, type ThemeMode } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { useI18n, type Locale } from '../i18n';
import { api } from '../lib/api';
import { downloadJson } from '../lib/clipboard';
import { describeError } from '../lib/errorText';
import { formatNumber, formatPrice } from '../lib/format';
import { clearLocalData, countRecords, exportLocalData } from '../lib/localDb';

export function SettingsPage() {
  const { t, locale, setLocale } = useI18n();
  const { user, logout, setUser } = useAuth();
  const { meta, refresh: refreshMeta } = useMeta();
  const { mode, setMode } = useTheme();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name ?? '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [recordCount, setRecordCount] = useState(0);
  const [clearOpen, setClearOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteText, setDeleteText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [checkoutBusy, setCheckoutBusy] = useState<string | null>(null);

  useEffect(() => {
    if (user) setName(user.name);
  }, [user]);

  useEffect(() => {
    void countRecords().then(setRecordCount);
  }, []);

  const currentPlan = meta?.plans.find((plan) => plan.id === user?.planId) ?? meta?.plans[0] ?? null;
  const otherPlans = (meta?.plans ?? []).filter((plan) => plan.id !== currentPlan?.id);

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    try {
      const { user: updated } = await api.updateProfile({ name: name.trim() });
      setUser(updated);
      toast(t('settings.saved'), 'success');
    } catch (error) {
      toast(describeError(error, t), 'error');
    } finally {
      setSavingProfile(false);
    }
  }

  async function changeLocale(next: Locale) {
    setLocale(next);
    if (!user) return;
    try {
      const { user: updated } = await api.updateProfile({ locale: next });
      setUser(updated);
    } catch {
      // التفضيل المحلي يكفي
    }
  }

  async function changePassword(event: FormEvent) {
    event.preventDefault();
    setSavingPassword(true);
    try {
      await api.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      toast(t('settings.passwordChanged'), 'success');
    } catch (error) {
      toast(describeError(error, t), 'error');
    } finally {
      setSavingPassword(false);
    }
  }

  async function exportData() {
    try {
      const local = await exportLocalData();
      let account: unknown = null;
      if (user) {
        account = await api.exportAccount().catch(() => null);
      }
      downloadJson(`rifd-export-${new Date().toISOString().slice(0, 10)}.json`, {
        app: 'rifd',
        version: meta?.version ?? null,
        exportedAt: new Date().toISOString(),
        local,
        account,
      });
      toast(t('settings.downloadReady'), 'success');
    } catch (error) {
      toast(describeError(error, t), 'error');
    }
  }

  async function confirmClear() {
    await clearLocalData();
    setRecordCount(0);
    setClearOpen(false);
    toast(t('common.saved'), 'success');
  }

  async function confirmDelete() {
    if (deleteText !== 'DELETE') return;
    setDeleting(true);
    try {
      await api.deleteAccount();
      await logout();
      toast(t('settings.accountDeleted'), 'success');
      navigate('/');
    } catch (error) {
      toast(describeError(error, t), 'error');
    } finally {
      setDeleting(false);
    }
  }

  async function checkout(planId: string) {
    setCheckoutBusy(planId);
    try {
      const { url } = await api.checkout(planId);
      window.location.assign(url);
    } catch (error) {
      toast(describeError(error, t), 'error');
    } finally {
      setCheckoutBusy(null);
    }
  }

  return (
    <div className="page">
      <PageHeader title={t('settings.title')} lead={t('settings.localOnlyNote')} eyebrow={t('common.account')} />

      {!user ? (
        <div className="notice notice-info">
          <Icon name="user" size={18} />
          <div>
            <strong>{t('settings.guestTitle')}</strong>
            <p>{t('settings.guestLead')}</p>
            <div className="notice-actions">
              <Link to="/register" className="btn btn-primary btn-sm">
                {t('common.signUp')}
              </Link>
              <Link to="/login" className="btn btn-ghost btn-sm">
                {t('common.signIn')}
              </Link>
            </div>
          </div>
        </div>
      ) : null}

      <div className="settings-grid">
        <div className="settings-col">
          {user ? (
            <Card>
              <CardHeader title={t('settings.profile')} lead={user.email} />
              <form className="stack" onSubmit={saveProfile}>
                <Input
                  label={t('settings.name')}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  minLength={2}
                  maxLength={60}
                  required
                />
                <Input label={t('settings.email')} value={user.email} readOnly disabled dir="ltr" />
                <div className="row-end">
                  <Button type="submit" loading={savingProfile} icon={<Icon name="check" size={15} />}>
                    {t('common.save')}
                  </Button>
                </div>
              </form>
            </Card>
          ) : null}

          <Card>
            <CardHeader title={t('settings.appearance')} />
            <div className="settings-row">
              <span>{t('settings.theme')}</span>
              <Segmented<ThemeMode>
                ariaLabel={t('settings.theme')}
                value={mode}
                onChange={setMode}
                options={[
                  { value: 'light', label: t('common.light'), icon: <Icon name="sun" size={15} /> },
                  { value: 'dark', label: t('common.dark'), icon: <Icon name="moon" size={15} /> },
                  { value: 'system', label: t('common.system'), icon: <Icon name="monitor" size={15} /> },
                ]}
              />
            </div>
            <div className="settings-row">
              <span>{t('settings.language')}</span>
              <Segmented<Locale>
                ariaLabel={t('settings.language')}
                value={locale}
                onChange={changeLocale}
                options={[
                  { value: 'ar', label: 'العربية' },
                  { value: 'en', label: 'English' },
                ]}
              />
            </div>
          </Card>

          <Card>
            <CardHeader title={t('settings.install')} lead={t('settings.installHint')} />
            <div className="install-row">
              <InstallPrompt />
            </div>
            <ul className="hint-list">
              <li>{t('settings.installAndroid')}</li>
              <li>{t('settings.installIos')}</li>
            </ul>
          </Card>
        </div>

        <div className="settings-col">
          <Card>
            <CardHeader
              title={t('settings.plan')}
              lead={currentPlan ? currentPlan.name[locale] : t('common.loading')}
              actions={<Badge tone="brand">{t('settings.planCurrent')}</Badge>}
            />
            {currentPlan ? (
              <>
                <div className="plan-summary">
                  <div>
                    <span>{t('usage.messages')}</span>
                    <strong>{formatNumber(currentPlan.limits.messagesPerDay, locale)}</strong>
                  </div>
                  <div>
                    <span>{t('usage.compare')}</span>
                    <strong>{formatNumber(currentPlan.limits.comparePerDay, locale)}</strong>
                  </div>
                  <div>
                    <span>{t('usage.files')}</span>
                    <strong>{formatNumber(currentPlan.limits.filesPerDay, locale)}</strong>
                  </div>
                  <div>
                    <span>{t('admin.priceAmount')}</span>
                    <strong>
                      {formatPrice(currentPlan.price.amount, currentPlan.price.currency, locale) ?? t('settings.planPriceUnset')}
                    </strong>
                  </div>
                </div>
                {!meta?.billing.enabled ? (
                  <p className="hint">{t('settings.billingDisabled')}</p>
                ) : (
                  <p className="hint">{t('settings.billingTestMode')}</p>
                )}
                {user && otherPlans.length > 0 ? (
                  <div className="plan-actions">
                    {otherPlans.map((plan) => (
                      <Button
                        key={plan.id}
                        size="sm"
                        variant="secondary"
                        loading={checkoutBusy === plan.id}
                        disabled={!meta?.billing.enabled || !plan.price.configured}
                        onClick={() => checkout(plan.id)}
                      >
                        {plan.name[locale]} — {formatPrice(plan.price.amount, plan.price.currency, locale) ?? t('pricing.priceUnset')}
                      </Button>
                    ))}
                  </div>
                ) : null}
                {!user ? (
                  <p className="hint">
                    <Link to="/login" className="text-link">
                      {t('common.signIn')}
                    </Link>
                  </p>
                ) : null}
                <p className="hint">{t('settings.upgradeNote')}</p>
              </>
            ) : (
              <p className="muted">{t('common.loading')}</p>
            )}
          </Card>

          <Card>
            <CardHeader
              title={t('settings.data')}
              lead={t('settings.records', { count: formatNumber(recordCount, locale) })}
            />
            <p className="hint">{t('settings.storageNote')}</p>
            <div className="settings-actions">
              <Button variant="secondary" size="sm" onClick={exportData} icon={<Icon name="download" size={15} />}>
                {t('settings.exportData')}
              </Button>
              <Button variant="danger" size="sm" onClick={() => setClearOpen(true)} icon={<Icon name="trash" size={15} />}>
                {t('settings.clearLocal')}
              </Button>
            </div>
            <p className="hint">{t('settings.exportHint')}</p>
          </Card>

          {user ? (
            <Card>
              <CardHeader title={t('settings.account')} lead={user.email} />
              <form className="stack" onSubmit={changePassword}>
                <Input
                  label={t('settings.currentPassword')}
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  required
                  minLength={1}
                />
                <Input
                  label={t('settings.newPassword')}
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  required
                  minLength={8}
                  hint={t('auth.passwordHint')}
                />
                <div className="row-end">
                  <Button
                    type="submit"
                    variant="secondary"
                    loading={savingPassword}
                    disabled={!currentPassword || newPassword.length < 8}
                    icon={<Icon name="key" size={15} />}
                  >
                    {t('settings.changePassword')}
                  </Button>
                </div>
              </form>
              <div className="settings-actions">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    await logout();
                    navigate('/');
                  }}
                  icon={<Icon name="logout" size={15} />}
                >
                  {t('settings.logout')}
                </Button>
              </div>
              <div className="danger-zone">
                <h3>{t('settings.dangerZone')}</h3>
                <p>{t('settings.deleteHint')}</p>
                <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)} icon={<Icon name="trash" size={15} />}>
                  {t('settings.deleteAccount')}
                </Button>
              </div>
            </Card>
          ) : null}

          <Card>
            <CardHeader title={t('settings.privacy')} />
            <ul className="hint-list">
              <li>{t('landing.privacyPoint1')}</li>
              <li>{t('landing.privacyPoint2')}</li>
              <li>{t('landing.privacyPoint3')}</li>
            </ul>
            <Link to="/privacy" className="text-link">
              {t('nav.privacy')} <Icon name="arrowLeft" size={14} />
            </Link>
          </Card>

          <Card>
            <CardHeader title={t('settings.about')} lead={t('settings.version', { version: meta?.version ?? '—' })} />
            <p className="hint">{t('app.description')}</p>
            <div className="settings-actions">
              <Link to="/terms" className="btn btn-ghost btn-sm">
                {t('nav.terms')}
              </Link>
              <Link to="/pricing" className="btn btn-ghost btn-sm">
                {t('nav.pricing')}
              </Link>
              <Button variant="ghost" size="sm" onClick={() => void refreshMeta()} icon={<Icon name="refresh" size={15} />}>
                {t('common.retry')}
              </Button>
            </div>
          </Card>
        </div>
      </div>

      <Modal
        open={clearOpen}
        title={t('settings.clearLocal')}
        closeLabel={t('common.close')}
        onClose={() => setClearOpen(false)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setClearOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="danger" onClick={confirmClear} icon={<Icon name="trash" size={15} />}>
              {t('common.delete')}
            </Button>
          </>
        }
      >
        <p>{t('settings.clearConfirm')}</p>
        <p className="hint">{t('settings.clearHint')}</p>
      </Modal>

      <Modal
        open={deleteOpen}
        title={t('settings.deleteAccount')}
        closeLabel={t('common.close')}
        onClose={() => {
          setDeleteOpen(false);
          setDeleteText('');
        }}
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => {
                setDeleteOpen(false);
                setDeleteText('');
              }}
            >
              {t('common.cancel')}
            </Button>
            <Button
              variant="danger"
              loading={deleting}
              disabled={deleteText !== 'DELETE'}
              onClick={confirmDelete}
              icon={<Icon name="trash" size={15} />}
            >
              {t('settings.deleteAccount')}
            </Button>
          </>
        }
      >
        <p>{t('settings.deleteHint')}</p>
        <label className="field">
          <span className="label">{t('settings.deleteConfirmWord')}</span>
          <input
            className="input"
            value={deleteText}
            onChange={(event) => setDeleteText(event.target.value)}
            placeholder={t('settings.deleteConfirmPlaceholder')}
            dir="ltr"
            autoComplete="off"
          />
        </label>
      </Modal>
    </div>
  );
}
