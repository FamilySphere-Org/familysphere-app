import { useMemo, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useToast } from '../../context/ToastContext';
import { useI18n } from '../../i18n';
import { parseAssistantContent } from '../../lib/actions';
import { copyText } from '../../lib/clipboard';
import { formatRelative } from '../../lib/format';
import type { MessageRecord } from '../../lib/localDb';
import { BrandMark } from '../BrandMark';
import { Icon } from '../Icon';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { ConfirmActionCard } from './ConfirmActionCard';

interface MessageBubbleProps {
  message: MessageRecord;
  onRetryOffline?: (message: MessageRecord) => void;
  onSaveNote?: (message: MessageRecord) => void;
}

function Markdown({ text }: { text: string }) {
  return (
    <div className="markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: (props) => <a {...props} target="_blank" rel="noopener noreferrer nofollow" />,
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}

export function MessageBubble({ message, onRetryOffline, onSaveNote }: MessageBubbleProps) {
  const { t, locale } = useI18n();
  const { toast } = useToast();
  const isUser = message.role === 'user';
  const meta = message.meta;
  const contentRef = useRef<HTMLDivElement>(null);

  const parsed = useMemo(
    () => (isUser ? { text: message.content, actions: [] } : parseAssistantContent(message.content)),
    [isUser, message.content],
  );

  const compareResults = meta?.compare;

  async function copy() {
    const text = compareResults
      ? compareResults.map((result) => `${result.providerName} (${result.model}):\n${result.text ?? result.error ?? ''}`).join('\n\n')
      : parsed.text;
    const ok = await copyText(text);
    if (ok) {
      toast(t('chat.copied'), 'success');
      return;
    }
    const node = contentRef.current;
    if (node) {
      const range = document.createRange();
      range.selectNodeContents(node);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
    toast(t('chat.copyManual'), 'info');
  }

  return (
    <article className={`message ${isUser ? 'message-user' : 'message-assistant'}`}>
      {!isUser ? (
        <header className="message-head">
          <BrandMark size={22} />
          <span className="message-author">{t('app.name')}</span>
          {meta?.providerName ? (
            <span className="message-source">
              {meta.providerName}
              {meta.model ? ` · ${meta.model}` : ''}
            </span>
          ) : null}
          {meta?.demo ? <Badge tone="gold">{t('chat.demoBadge')}</Badge> : null}
          {meta?.error ? <Badge tone="danger">{t('common.error')}</Badge> : null}
        </header>
      ) : null}

      <div className={`bubble ${isUser ? 'bubble-user' : 'bubble-assistant'}`}>
        <div className="message-copy-source" ref={contentRef}>
        {meta?.offline ? (
          <div className="offline-notice">
            <p>
              <Icon name="wifiOff" size={16} /> {t('chat.offlineNotice')}
            </p>
            <div className="offline-actions">
              {onRetryOffline ? (
                <Button size="sm" variant="secondary" onClick={() => onRetryOffline(message)} icon={<Icon name="refresh" size={15} />}>
                  {t('common.retry')}
                </Button>
              ) : null}
              {onSaveNote ? (
                <Button size="sm" variant="ghost" onClick={() => onSaveNote(message)} icon={<Icon name="notes" size={15} />}>
                  {t('chat.saveAsNote')}
                </Button>
              ) : null}
            </div>
          </div>
        ) : compareResults ? (
          <div className="compare-grid">
            {compareResults.map((result) => {
              const cleaned = result.text ? parseAssistantContent(result.text).text : '';
              return (
                <div key={`${result.providerId}-${result.model}`} className={`compare-card ${result.ok ? '' : 'is-error'}`}>
                  <header>
                    <strong>{result.providerName}</strong>
                    <Badge tone="muted">{result.model}</Badge>
                  </header>
                  {result.ok ? <Markdown text={cleaned} /> : <p className="error-text">{result.error}</p>}
                  <footer>
                    {typeof result.latencyMs === 'number' ? <span>{t('chat.latency', { ms: result.latencyMs })}</span> : null}
                  </footer>
                </div>
              );
            })}
          </div>
        ) : isUser ? (
          <p className="user-text">{message.content}</p>
        ) : (
          <Markdown text={parsed.text || message.content} />
        )}
        </div>

        {meta?.demo && !compareResults ? <p className="demo-hint">{t('chat.demoHint')}</p> : null}

        {meta?.citations?.length ? (
          <div className="citations">
            <strong>{t('chat.sources')}</strong>
            <ul>
              {meta.citations.map((citation) => (
                <li key={citation.url}>
                  <a href={citation.url} target="_blank" rel="noopener noreferrer nofollow">
                    {citation.title}
                    <Icon name="external" size={12} />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {!isUser && parsed.actions.length > 0
          ? parsed.actions.map((action, index) => (
              <ConfirmActionCard key={`${message.id}-${index}`} action={action} messageId={message.id} index={index} />
            ))
          : null}
      </div>

      {!isUser ? (
        <footer className="message-foot">
          <span>{formatRelative(message.createdAt, locale)}</span>
          {typeof meta?.latencyMs === 'number' ? <span>{t('chat.latency', { ms: meta.latencyMs })}</span> : null}
          {meta?.usage?.outputTokens ? <span>{t('chat.tokens', { count: meta.usage.outputTokens })}</span> : null}
          <button type="button" className="link-button" onClick={copy}>
            <Icon name="copy" size={14} />
            {t('chat.copy')}
          </button>
        </footer>
      ) : null}
    </article>
  );
}
