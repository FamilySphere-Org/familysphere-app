import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { useI18n } from '../i18n';

export function NotFoundPage() {
  const { t } = useI18n();
  return (
    <div className="notfound">
      <span className="notfound-code">404</span>
      <h1>{t('common.error')}</h1>
      <p>{t('error.generic')}</p>
      <Link to="/" className="btn btn-primary">
        <Icon name="arrowLeft" size={16} />
        <span>{t('nav.home')}</span>
      </Link>
    </div>
  );
}
