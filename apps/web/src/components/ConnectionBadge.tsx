import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useConnectivity } from '../context/ConnectivityContext';
import { useI18n } from '../i18n';
import { formatRelative } from '../lib/format';
import { getSyncStatus, subscribeSync, type SyncStatus } from '../lib/sync';
import { Icon } from './Icon';

export function ConnectionBadge({ showSync = true }: { showSync?: boolean }) {
  const { online } = useConnectivity();
  const { user } = useAuth();
  const { t, locale } = useI18n();
  const [sync, setSync] = useState<SyncStatus>(() => getSyncStatus());

  useEffect(() => subscribeSync(setSync), []);

  let syncLabel: string | null = null;
  if (user && showSync) {
    if (sync.state === 'syncing') syncLabel = t('sync.syncing');
    else if (sync.state === 'pending') syncLabel = t('sync.pending', { count: sync.pending });
    else if (sync.state === 'error') syncLabel = t('sync.error');
    else if (sync.state === 'offline') syncLabel = t('sync.offline');
    else if (sync.state === 'synced') syncLabel = t('sync.synced');
    else syncLabel = t('sync.localOnly');
  }

  return (
    <div className="connection-group">
      <span className={`status-pill ${online ? 'is-online' : 'is-offline'}`} title={t('status.connection')}>
        <span className="status-dot" aria-hidden="true" />
        {online ? t('common.online') : t('common.offline')}
      </span>
      {syncLabel ? (
        <span
          className={`sync-pill ${sync.state === 'error' ? 'is-error' : ''}`}
          title={sync.lastSyncAt ? t('sync.lastSync', { time: formatRelative(sync.lastSyncAt, locale) }) : t('usage.syncNever')}
        >
          <Icon name={sync.state === 'offline' ? 'wifiOff' : 'sync'} size={14} />
          {syncLabel}
        </span>
      ) : null}
    </div>
  );
}
