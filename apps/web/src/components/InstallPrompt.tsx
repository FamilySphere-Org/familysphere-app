import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import { useToast } from '../context/ToastContext';
import { Icon } from './Icon';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function InstallPrompt({ variant = 'button' }: { variant?: 'button' | 'banner' }) {
  const { t } = useI18n();
  const { toast } = useToast();
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia?.('(display-mode: standalone)').matches;
    setInstalled(Boolean(standalone));

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setDeferred(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      toast(t('pwa.installed'), 'success');
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [t, toast]);

  if (installed || dismissed) return null;

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    const choice = await deferred.userChoice;
    if (choice.outcome === 'accepted') setDeferred(null);
  };

  if (!deferred) return null;

  if (variant === 'banner') {
    return (
      <div className="install-banner">
        <div>
          <strong>{t('pwa.installTitle')}</strong>
          <p>{t('pwa.installBody')}</p>
        </div>
        <div className="install-actions">
          <button type="button" className="btn btn-primary btn-sm" onClick={install}>
            <Icon name="install" size={16} />
            <span>{t('pwa.installButton')}</span>
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDismissed(true)}>
            {t('common.dismiss')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <button type="button" className="btn btn-secondary btn-sm" onClick={install}>
      <Icon name="install" size={16} />
      <span>{t('pwa.installButton')}</span>
    </button>
  );
}
