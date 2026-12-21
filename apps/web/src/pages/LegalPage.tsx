import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { PageHeader } from '../components/ui/PageHeader';
import { LEGAL_UPDATED, PRIVACY, TERMS } from '../content/legal';
import { useI18n } from '../i18n';
import { formatDate } from '../lib/format';

export function LegalPage({ kind }: { kind: 'terms' | 'privacy' }) {
  const { t, locale } = useI18n();
  const sections = kind === 'terms' ? TERMS : PRIVACY;

  return (
    <div className="page page-public legal">
      <PageHeader
        title={kind === 'terms' ? t('legal.termsTitle') : t('legal.privacyTitle')}
        eyebrow={t('app.name')}
        lead={t('legal.updated', { date: formatDate(LEGAL_UPDATED, locale) })}
      />

      <div className="notice notice-warn">
        <Icon name="alert" size={18} />
        <p>{t('legal.draftBanner')}</p>
      </div>

      <div className="legal-layout">
        <nav className="legal-toc" aria-label={t('common.open')}>
          {sections.map((section, index) => (
            <a key={section.title.en} href={`#section-${index}`}>
              {index + 1}. {section.title[locale]}
            </a>
          ))}
        </nav>
        <article className="legal-body">
          {sections.map((section, index) => (
            <section key={section.title.en} id={`section-${index}`}>
              <h2>
                <span className="legal-number">{index + 1}</span>
                {section.title[locale]}
              </h2>
              {section.body.map((paragraph) => (
                <p key={paragraph.en}>{paragraph[locale]}</p>
              ))}
            </section>
          ))}
          <p className="legal-foot">
            <Link to={kind === 'terms' ? '/privacy' : '/terms'} className="text-link">
              {kind === 'terms' ? t('nav.privacy') : t('nav.terms')}
            </Link>
          </p>
        </article>
      </div>
    </div>
  );
}
