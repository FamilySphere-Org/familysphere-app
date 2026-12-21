import { useEffect, useRef, type KeyboardEvent } from 'react';
import { useI18n } from '../../i18n';
import { Icon } from '../Icon';
import { Spinner } from '../ui/Spinner';

interface ComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  onStop: () => void;
  busy: boolean;
  disabled?: boolean;
  attachment: { name: string; truncated: boolean } | null;
  attaching: boolean;
  onAttach: (file: File) => void;
  onRemoveAttachment: () => void;
  usageLine?: string;
}

export function Composer({
  value,
  onChange,
  onSend,
  onStop,
  busy,
  disabled = false,
  attachment,
  attaching,
  onAttach,
  onRemoveAttachment,
  usageLine,
}: ComposerProps) {
  const { t } = useI18n();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const element = textareaRef.current;
    if (!element) return;
    element.style.height = 'auto';
    element.style.height = `${Math.min(element.scrollHeight, 200)}px`;
  }, [value]);

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      if (!busy && !disabled && value.trim()) onSend();
    }
  }

  return (
    <div className="composer">
      {attachment ? (
        <div className="attachment-chip">
          <Icon name="paperclip" size={14} />
          <span className="attachment-name">{attachment.name}</span>
          {attachment.truncated ? <span className="badge badge-warn">{t('common.preview')}</span> : null}
          <button type="button" className="link-button" onClick={onRemoveAttachment} aria-label={t('common.close')}>
            <Icon name="close" size={14} />
          </button>
        </div>
      ) : null}

      <div className="composer-box">
        <textarea
          ref={textareaRef}
          className="composer-input"
          rows={1}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder={t('chat.placeholder')}
          aria-label={t('chat.placeholder')}
          disabled={disabled}
        />
        <div className="composer-buttons">
          <input
            ref={fileRef}
            type="file"
            accept=".txt,.md,.markdown,.csv,.json,.html,.htm,.yaml,.yml,.log"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) onAttach(file);
              event.target.value = '';
            }}
          />
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            aria-label={t('chat.attach')}
            title={t('chat.attachHint')}
            onClick={() => fileRef.current?.click()}
            disabled={attaching || busy}
          >
            {attaching ? <Spinner size={16} /> : <Icon name="paperclip" />}
          </button>
          {busy ? (
            <button type="button" className="btn btn-danger btn-icon" aria-label={t('chat.stop')} onClick={onStop}>
              <Icon name="stop" />
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-icon"
              aria-label={t('chat.send')}
              onClick={onSend}
              disabled={!value.trim() || disabled}
            >
              <Icon name="send" />
            </button>
          )}
        </div>
      </div>

      <div className="composer-meta">
        <span>{usageLine}</span>
        <span className="composer-hint">{t('chat.attachHint')}</span>
      </div>
    </div>
  );
}
