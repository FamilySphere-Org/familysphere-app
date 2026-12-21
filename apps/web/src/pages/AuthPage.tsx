import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { BrandMark } from '../components/BrandMark';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Field';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n';
import { describeError } from '../lib/errorText';

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { t, locale } = useI18n();
  const { user, loading, login, register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!loading && user) return <Navigate to="/app" replace />;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === 'register') {
        if (name.trim().length < 2) {
          setError(t('error.validation'));
          return;
        }
        await register(name.trim(), email.trim(), password, locale);
      } else {
        await login(email.trim(), password);
      }
      navigate('/app', { replace: true });
    } catch (err) {
      setError(describeError(err, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <Link to="/" className="brand auth-brand">
          <BrandMark size={44} />
          <span className="brand-text">
            <strong>{t('app.name')}</strong>
            <small>{t('app.tagline')}</small>
          </span>
        </Link>

        <h1>{mode === 'login' ? t('auth.loginTitle') : t('auth.registerTitle')}</h1>
        <p className="auth-lead">{mode === 'login' ? t('auth.loginLead') : t('auth.registerLead')}</p>

        <form className="stack" onSubmit={onSubmit} noValidate>
          {mode === 'register' ? (
            <Input
              label={t('common.name')}
              name="name"
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              minLength={2}
              maxLength={60}
            />
          ) : null}
          <Input
            label={t('common.email')}
            name="email"
            type="email"
            dir="ltr"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          <Input
            label={t('common.password')}
            name="password"
            type="password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            hint={mode === 'register' ? t('auth.passwordHint') : undefined}
            required
            minLength={mode === 'register' ? 8 : 1}
            maxLength={200}
          />

          {error ? (
            <p className="form-error" role="alert">
              {error}
            </p>
          ) : null}

          <Button type="submit" loading={busy} block size="lg">
            {mode === 'login' ? t('auth.submitLogin') : t('auth.submitRegister')}
          </Button>
        </form>

        {mode === 'register' ? <p className="auth-terms">{t('auth.termsNote')}</p> : null}

        <div className="auth-switch">
          <span>{mode === 'login' ? t('auth.noAccount') : t('auth.hasAccount')}</span>
          <Link to={mode === 'login' ? '/register' : '/login'} className="text-link">
            {mode === 'login' ? t('common.signUp') : t('common.signIn')}
          </Link>
        </div>

        <div className="auth-guest">
          <p>{t('auth.guestNote')}</p>
          <Link to="/app" className="btn btn-secondary btn-sm">
            {t('auth.continueGuest')}
          </Link>
        </div>
      </div>
      <div className="auth-side" aria-hidden="true">
        <div className="auth-side-inner">
          <span className="pill">
            <BrandMark size={18} />
            {t('app.tagline')}
          </span>
          <h2>{t('landing.heroTitle')}</h2>
          <p>{t('landing.heroLead')}</p>
        </div>
      </div>
    </div>
  );
}
