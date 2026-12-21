import { Link } from 'react-router-dom';
import { BrandMark } from '../components/BrandMark';
import { Icon } from '../components/Icon';
import { InstallPrompt } from '../components/InstallPrompt';
import { FAQS, FEATURES, STEPS, pick } from '../content/marketing';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n';

export function LandingPage() {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const ctaTo = user ? '/app' : '/register';

  return (
    <div className="landing">
      <section className="hero container">
        <div className="hero-copy">
          <span className="pill">
            <Icon name="sparkles" size={14} />
            {t('landing.badge')}
          </span>
          <h1 className="hero-title">{t('landing.heroTitle')}</h1>
          <p className="hero-lead">{t('landing.heroLead')}</p>
          <div className="hero-actions">
            <Link className="btn btn-primary btn-lg" to={ctaTo}>
              <span>{t('landing.ctaPrimary')}</span>
              <Icon name="arrowLeft" size={18} />
            </Link>
            <Link className="btn btn-secondary btn-lg" to="/app">
              {t('landing.ctaSecondary')}
            </Link>
          </div>
          <p className="hero-note">{t('landing.note')}</p>
          <dl className="hero-stats">
            <div>
              <dt>{t('landing.statOffline')}</dt>
              <dd>100%</dd>
            </div>
            <div>
              <dt>{t('landing.statProviders')}</dt>
              <dd>2</dd>
            </div>
            <div>
              <dt>{t('landing.statLocal')}</dt>
              <dd>IndexedDB</dd>
            </div>
          </dl>
        </div>

        <div className="hero-art" aria-hidden="true">
          <div className="mock-window">
            <div className="mock-top">
              <BrandMark size={22} />
              <span>رِفد</span>
              <span className="mock-status">
                <span className="status-dot is-online" /> متصل
              </span>
            </div>
            <div className="mock-body">
              <div className="mock-msg user">رتّب لي خطة أسبوع هادئ مع وقت للكتابة.</div>
              <div className="mock-msg bot">
                <span className="mock-badge">مخطّط · إجابة نموذج</span>
                <p>ثلاثة محاور: الكتابة صباحًا، مراجعة قصيرة بعد الظهر، ومساحة للطوارئ.</p>
                <ul>
                  <li>جلسة كتابة 45 دقيقة</li>
                  <li>مراجعة 20 دقيقة</li>
                </ul>
              </div>
              <div className="mock-task">
                <span className="mock-check">
                  <Icon name="check" size={13} />
                </span>
                <span>جلسة كتابة 45 دقيقة</span>
                <span className="mock-tag">مهمة</span>
              </div>
            </div>
            <div className="mock-composer">
              <span>اكتب رسالتك…</span>
              <span className="mock-send">
                <Icon name="send" size={14} />
              </span>
            </div>
          </div>
          <div className="hero-orbit hero-orbit-a" />
          <div className="hero-orbit hero-orbit-b" />
        </div>
      </section>

      <section className="section container" aria-labelledby="features-title">
        <div className="section-head">
          <h2 id="features-title">{t('landing.featuresTitle')}</h2>
          <p>{t('landing.featuresLead')}</p>
        </div>
        <div className="feature-grid">
          {FEATURES.map((feature) => (
            <article key={feature.icon} className="feature">
              <span className="feature-icon">
                <Icon name={feature.icon} size={20} />
              </span>
              <h3>{pick(feature.title, locale)}</h3>
              <p>{pick(feature.body, locale)}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="band">
        <div className="container band-inner">
          <div className="band-copy">
            <span className="band-icon">
              <Icon name="wifiOff" size={22} />
            </span>
            <h2>{t('landing.offlineTitle')}</h2>
            <p>{t('landing.offlineLead')}</p>
            <ul className="check-list">
              <li>
                <Icon name="check" size={16} /> {t('landing.offlinePoint1')}
              </li>
              <li>
                <Icon name="check" size={16} /> {t('landing.offlinePoint2')}
              </li>
              <li>
                <Icon name="check" size={16} /> {t('landing.offlinePoint3')}
              </li>
            </ul>
          </div>
          <div className="band-art">
            <div className="offline-card">
              <span className="offline-pill">
                <Icon name="wifiOff" size={14} /> {t('common.offline')}
              </span>
              <strong>{t('tasks.title')}</strong>
              <div className="offline-row">
                <span className="mock-check">
                  <Icon name="check" size={13} />
                </span>
                مراجعة المسوّدة
              </div>
              <div className="offline-row">
                <span className="mock-check is-empty" />
                كتابة المقدمة
              </div>
              <small>{t('sync.pending', { count: 2 })}</small>
            </div>
          </div>
        </div>
      </section>

      <section className="section container" aria-labelledby="privacy-title">
        <div className="split">
          <div>
            <span className="eyebrow">{t('landing.privacyTitle')}</span>
            <h2 id="privacy-title">{t('landing.privacyTitle')}</h2>
            <p className="section-lead">{t('landing.privacyLead')}</p>
            <ul className="check-list">
              <li>
                <Icon name="shield" size={16} /> {t('landing.privacyPoint1')}
              </li>
              <li>
                <Icon name="download" size={16} /> {t('landing.privacyPoint2')}
              </li>
              <li>
                <Icon name="trash" size={16} /> {t('landing.privacyPoint3')}
              </li>
            </ul>
            <Link className="text-link" to="/privacy">
              {t('nav.privacy')} <Icon name="arrowLeft" size={14} />
            </Link>
          </div>
          <div className="split-art">
            <div className="privacy-card">
              <div className="privacy-row">
                <Icon name="lock" size={18} />
                <div>
                  <strong>نص المحادثة</strong>
                  <small>محلي، ويُزامَن فقط عند تفعيل الحساب</small>
                </div>
                <span className="badge badge-brand">تحت سيطرتك</span>
              </div>
              <div className="privacy-row">
                <Icon name="chart" size={18} />
                <div>
                  <strong>سجل التدقيق</strong>
                  <small>نوع الطلب وزمنه</small>
                </div>
                <span className="badge badge-muted">بلا محتوى</span>
              </div>
              <div className="privacy-row">
                <Icon name="key" size={18} />
                <div>
                  <strong>مفاتيح المزوّدين</strong>
                  <small>على الخادم فقط</small>
                </div>
                <span className="badge badge-gold">سرّي</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="band band-soft">
        <div className="container band-inner">
          <div className="band-copy">
            <span className="band-icon">
              <Icon name="key" size={22} />
            </span>
            <h2>{t('landing.providersTitle')}</h2>
            <p>{t('landing.providersLead')}</p>
            <ul className="check-list">
              <li>
                <Icon name="check" size={16} /> {t('landing.providersPoint1')}
              </li>
              <li>
                <Icon name="check" size={16} /> {t('landing.providersPoint2')}
              </li>
              <li>
                <Icon name="check" size={16} /> {t('landing.providersPoint3')}
              </li>
            </ul>
          </div>
          <div className="band-art">
            <div className="provider-card">
              <div className="provider-row">
                <span className="provider-name">وضع العرض</span>
                <span className="badge badge-gold">{t('common.demo')}</span>
              </div>
              <div className="provider-row">
                <span className="provider-name">OpenAI</span>
                <span className="badge badge-muted">{t('common.notConfigured')}</span>
              </div>
              <div className="provider-row">
                <span className="provider-name">Anthropic</span>
                <span className="badge badge-muted">{t('common.notConfigured')}</span>
              </div>
              <small>لا يظهر «متصل» قبل الاختبار الفعلي.</small>
            </div>
          </div>
        </div>
      </section>

      <section className="section container" aria-labelledby="how-title">
        <div className="section-head">
          <h2 id="how-title">{t('landing.howTitle')}</h2>
          <p>{t('landing.howLead')}</p>
        </div>
        <ol className="steps">
          {STEPS.map((step, index) => (
            <li key={step.title.en}>
              <span className="step-number">{index + 1}</span>
              <h3>{pick(step.title, locale)}</h3>
              <p>{pick(step.body, locale)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="section container" aria-labelledby="faq-title">
        <div className="section-head">
          <h2 id="faq-title">{t('landing.faqTitle')}</h2>
        </div>
        <div className="faq-list">
          {FAQS.map((faq) => (
            <details key={faq.q.en} className="faq">
              <summary>{pick(faq.q, locale)}</summary>
              <p>{pick(faq.a, locale)}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="cta-band">
        <div className="container cta-inner">
          <div>
            <h2>{t('landing.ctaTitle')}</h2>
            <p>{t('landing.ctaLead')}</p>
          </div>
          <div className="cta-actions">
            <Link className="btn btn-primary btn-lg" to={ctaTo}>
              {t('common.getStarted')}
            </Link>
            <InstallPrompt />
          </div>
        </div>
      </section>
    </div>
  );
}
