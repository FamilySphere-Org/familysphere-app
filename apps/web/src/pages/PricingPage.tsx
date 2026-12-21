import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { PageHeader } from '../components/ui/PageHeader';
import { Spinner } from '../components/ui/Spinner';
import { useAuth } from '../context/AuthContext';
import { useMeta } from '../context/MetaContext';
import { useToast } from '../context/ToastContext';
import { useI18n } from '../i18n';
import { api } from '../lib/api';
import { describeError } from '../lib/errorText';
import { formatNumber, formatPrice } from '../lib/format';
import type { Plan } from '../lib/types';

export function PricingPage() {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const { meta, loading } = useMeta();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [busy, setBusy] = useState<string | null>(null);

  const plans = meta?.plans ?? [];
  const billingEnabled = Boolean(meta?.billing.enabled);

  async function choose(plan: Plan) {
    if (!user) {
      navigate('/register');
      return;
    }
    if (!billingEnabled) {
      toast(t('settings.billingDisabled'), 'info');
      return;
    }
    if (!plan.price.configured) {
      toast(t('settings.checkoutUnavailable'), 'info');
      return;
    }
    setBusy(plan.id);
    try {
      const { url } = await api.checkout(plan.id);
      window.location.assign(url);
    } catch (error) {
      toast(describeError(error, t), 'error');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="page page-public">
      <PageHeader title={t('pricing.title')} lead={t('pricing.lead')} eyebrow={t('nav.pricing')} />

      {!billingEnabled ? (
        <div className="notice notice-info">
          <Icon name="lock" size={18} />
          <div>
            <strong>{t('pricing.billingDisabled')}</strong>
            <p>{t('settings.upgradeNote')}</p>
          </div>
        </div>
      ) : null}

      {loading && plans.length === 0 ? (
        <div className="center">
          <Spinner size={26} />
        </div>
      ) : (
        <div className="pricing-grid">
          {plans.map((plan) => {
            const price = formatPrice(plan.price.amount, plan.price.currency, locale);
            const isCurrent = user?.planId === plan.id;
            return (
              <article key={plan.id} className={`plan-card ${isCurrent ? 'is-current' : ''}`}>
                <header>
                  <h2>{plan.name[locale]}</h2>
                  <p>{plan.tagline[locale]}</p>
                </header>
                <div className="plan-price">
                  {price ? (
                    <>
                      <strong>{price}</strong>
                      <span>/{plan.price.interval === 'month' ? t('pricing.perMonth') : plan.price.interval}</span>
                    </>
                  ) : (
                    <>
                      <strong className="price-unset">{t('pricing.priceUnset')}</strong>
                      <span>{t('pricing.priceUnsetHint')}</span>
                    </>
                  )}
                </div>
                <ul className="plan-features">
                  {plan.features[locale].map((feature) => (
                    <li key={feature}>
                      <Icon name="check" size={15} />
                      {feature}
                    </li>
                  ))}
                </ul>
                <dl className="plan-limits">
                  <div>
                    <dt>{t('usage.messages')}</dt>
                    <dd>{formatNumber(plan.limits.messagesPerDay, locale)}</dd>
                  </div>
                  <div>
                    <dt>{t('usage.compare')}</dt>
                    <dd>{formatNumber(plan.limits.comparePerDay, locale)}</dd>
                  </div>
                  <div>
                    <dt>{t('usage.files')}</dt>
                    <dd>{formatNumber(plan.limits.filesPerDay, locale)}</dd>
                  </div>
                </dl>
                <button
                  type="button"
                  className={`btn ${isCurrent ? 'btn-secondary' : 'btn-primary'} btn-block`}
                  onClick={() => choose(plan)}
                  disabled={busy !== null || isCurrent || !plan.price.configured || !billingEnabled}
                >
                  {busy === plan.id ? <Spinner size={16} /> : null}
                  <span>
                    {isCurrent
                      ? t('pricing.currentPlan')
                      : !billingEnabled
                        ? t('pricing.billingDisabled')
                        : plan.price.configured
                          ? t('pricing.choose')
                          : t('pricing.priceUnset')}
                  </span>
                </button>
              </article>
            );
          })}
        </div>
      )}

      <div className="notice notice-warn">
        <Icon name="alert" size={18} />
        <p>{t('pricing.ownerNote')}</p>
      </div>

      <section className="section">
        <h2 className="section-title">{t('pricing.faqTitle')}</h2>
        <div className="faq-list">
          <details className="faq">
            <summary>{t('usage.window')}</summary>
            <p>{t('chat.messageLimit', { used: 0, limit: plans[0]?.limits.messagesPerDay ?? 0 })}</p>
          </details>
          <details className="faq">
            <summary>{t('pricing.billingTest')}</summary>
            <p>{t('settings.upgradeNote')}</p>
          </details>
          <details className="faq">
            <summary>{t('settings.guestTitle')}</summary>
            <p>{t('settings.guestLead')}</p>
          </details>
        </div>
      </section>

      <p className="center-note">
        <Link to="/privacy" className="text-link">
          {t('nav.privacy')}
        </Link>
        <span aria-hidden="true"> · </span>
        <Link to="/terms" className="text-link">
          {t('nav.terms')}
        </Link>
      </p>
    </div>
  );
}
