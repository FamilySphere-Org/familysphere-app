import { useI18n, type DictKey } from '../i18n';
import { useTheme, type ThemeMode } from '../context/ThemeContext';
import { Icon } from './Icon';

const THEMES: { mode: ThemeMode; icon: 'sun' | 'moon' | 'monitor'; key: DictKey }[] = [
  { mode: 'light', icon: 'sun', key: 'common.light' },
  { mode: 'dark', icon: 'moon', key: 'common.dark' },
  { mode: 'system', icon: 'monitor', key: 'common.system' },
];

export function ThemeLangControls({ compact = false }: { compact?: boolean }) {
  const { mode, setMode } = useTheme();
  const { locale, setLocale, t } = useI18n();

  return (
    <div className={`prefs ${compact ? 'prefs-compact' : ''}`}>
      <div className="theme-switch" role="group" aria-label={t('common.theme')}>
        {THEMES.map((item) => (
          <button
            key={item.mode}
            type="button"
            className={`theme-btn ${mode === item.mode ? 'is-active' : ''}`}
            aria-pressed={mode === item.mode}
            aria-label={t(item.key)}
            title={t(item.key)}
            onClick={() => setMode(item.mode)}
          >
            <Icon name={item.icon} size={16} />
          </button>
        ))}
      </div>
      <button
        type="button"
        className="btn btn-ghost btn-sm lang-btn"
        aria-label={t('common.language')}
        title={t('common.language')}
        onClick={() => setLocale(locale === 'ar' ? 'en' : 'ar')}
      >
        <Icon name="globe" size={16} />
        <span>{locale === 'ar' ? 'EN' : 'ع'}</span>
      </button>
    </div>
  );
}
