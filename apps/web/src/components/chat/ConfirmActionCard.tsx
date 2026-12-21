import { useState } from 'react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Icon } from '../Icon';
import { useToast } from '../../context/ToastContext';
import { useI18n } from '../../i18n';
import { actionKey, executeAction, isActionDone, markActionDone, type ProposedAction } from '../../lib/actions';

export function ConfirmActionCard({
  action,
  messageId,
  index,
}: {
  action: ProposedAction;
  messageId: string;
  index: number;
}) {
  const { t } = useI18n();
  const { toast } = useToast();
  const key = actionKey(messageId, index);
  const [done, setDone] = useState(() => isActionDone(key));
  const [busy, setBusy] = useState(false);

  const typeLabel =
    action.type === 'create_task'
      ? t('tasks.new')
      : action.type === 'create_note'
        ? t('notes.new')
        : action.type === 'create_project'
          ? t('projects.new')
          : t('common.delete');

  async function confirm() {
    setBusy(true);
    try {
      const { summary } = await executeAction(action);
      markActionDone(key);
      setDone(true);
      toast(`${t('chat.actionDone')}: ${summary}`, 'success');
    } catch {
      toast(t('error.generic'), 'error');
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="action-card is-done">
        <Icon name="check" size={16} />
        <span>{t('chat.actionDone')}</span>
        <strong>{action.title}</strong>
      </div>
    );
  }

  return (
    <div className="action-card" role="group" aria-label={t('chat.actionProposed')}>
      <div className="action-head">
        <span className="action-kind">
          <Icon name="sparkles" size={15} />
          {t('chat.actionProposed')}
        </span>
        <Badge tone="brand">{typeLabel}</Badge>
      </div>
      <strong className="action-title">{action.title}</strong>
      {action.note ? <p className="action-note">{action.note}</p> : null}
      {action.dueDate ? (
        <small className="action-due">
          <Icon name="clock" size={13} /> {action.dueDate}
        </small>
      ) : null}
      <p className="action-hint">{t('chat.actionNeedsConfirm')}</p>
      <div className="action-actions">
        <Button size="sm" loading={busy} onClick={confirm} icon={<Icon name="check" size={15} />}>
          {t('chat.actionConfirm')}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            markActionDone(key);
            setDone(true);
          }}
        >
          {t('chat.actionCancel')}
        </Button>
      </div>
    </div>
  );
}
