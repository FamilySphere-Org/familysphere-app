import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Composer } from '../components/chat/Composer';
import { MessageBubble } from '../components/chat/MessageBubble';
import { Icon } from '../components/Icon';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import { Spinner } from '../components/ui/Spinner';
import { useAuth } from '../context/AuthContext';
import { useConnectivity } from '../context/ConnectivityContext';
import { useMeta } from '../context/MetaContext';
import { useToast } from '../context/ToastContext';
import { useI18n } from '../i18n';
import { ApiError, api } from '../lib/api';
import { AGENTS, agentLabel } from '../lib/agents';
import { describeError } from '../lib/errorText';
import { formatNumber, formatRelative } from '../lib/format';
import {
  addMessage,
  deleteConversation,
  listConversations,
  renameConversation,
  saveConversation,
  createConversation,
  createNote,
  saveNote,
} from '../lib/repo';
import { listMessages, softDelete, type ConversationRecord, type MessageRecord } from '../lib/localDb';
import type { AgentId, ProviderInfo } from '../lib/types';

interface Attachment {
  name: string;
  text: string;
  truncated: boolean;
}

const PROVIDER_KEY = 'rifd.provider';
const MODEL_KEY = 'rifd.model';

export function ChatPage() {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const { online } = useConnectivity();
  const { meta } = useMeta();
  const { toast } = useToast();
  const navigate = useNavigate();
  const { conversationId } = useParams();

  const [providers, setProviders] = useState<ProviderInfo[]>([]);
  const [providersLoaded, setProvidersLoaded] = useState(false);
  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [agent, setAgent] = useState<AgentId>('general');
  const [providerId, setProviderId] = useState<string>(() => localStorage.getItem(PROVIDER_KEY) ?? '');
  const [model, setModel] = useState<string>(() => localStorage.getItem(MODEL_KEY) ?? '');
  const [compareMode, setCompareMode] = useState(false);
  const [compareTargets, setCompareTargets] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [attaching, setAttaching] = useState(false);
  const [showList, setShowList] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ConversationRecord | null>(null);
  const [usageInfo, setUsageInfo] = useState<{ used: number; limit: number } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const loadedConversationRef = useRef<string | null>(null);

  const activeConversation = conversations.find((conversation) => conversation.id === activeId) ?? null;
  const configuredProviders = providers.filter((provider) => provider.configured);
  const selectedProvider =
    configuredProviders.find((provider) => provider.id === providerId) ??
    configuredProviders.find((provider) => provider.kind === 'cloud') ??
    configuredProviders.find((provider) => provider.id === 'demo') ??
    configuredProviders[0] ??
    null;
  const effectiveModel = selectedProvider?.models.includes(model) ? model : selectedProvider?.models[0] ?? '';
  const cloudProviders = providers.filter((provider) => provider.kind === 'cloud' && provider.configured);

  const refreshConversations = useCallback(async () => {
    setConversations(await listConversations());
  }, []);

  useEffect(() => {
    let active = true;
    api
      .providers()
      .then((result) => {
        if (!active) return;
        setProviders(result.providers);
        setProvidersLoaded(true);
      })
      .catch(() => {
        if (active) setProvidersLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const list = await listConversations();
      if (!active) return;
      setConversations(list);
      if (!conversationId) {
        setActiveId(null);
        setMessages([]);
        loadedConversationRef.current = null;
        return;
      }
      const conversation = list.find((item) => item.id === conversationId);
      if (!conversation) {
        setActiveId(null);
        setMessages([]);
        loadedConversationRef.current = null;
        return;
      }
      setActiveId(conversation.id);
      setAgent(conversation.agent);
      if (conversation.providerId) setProviderId(conversation.providerId);
      if (conversation.model) setModel(conversation.model);
      if (loadedConversationRef.current === conversation.id) return;
      const loaded = await listMessages(conversation.id);
      if (active) {
        setMessages(loaded);
        loadedConversationRef.current = conversation.id;
      }
    })();
    return () => {
      active = false;
    };
  }, [conversationId]);

  useEffect(() => {
    api
      .usage(7)
      .then((result) => setUsageInfo({ used: result.usage.messages, limit: result.plan.limits.messagesPerDay }))
      .catch(() => setUsageInfo(null));
  }, [user]);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    element.scrollTo({ top: element.scrollHeight, behavior: 'smooth' });
  }, [messages.length, busy]);

  useEffect(() => {
    if (selectedProvider && selectedProvider.id !== providerId) {
      setProviderId(selectedProvider.id);
    }
  }, [selectedProvider, providerId]);

  function chooseProvider(id: string) {
    const provider = providers.find((item) => item.id === id);
    if (!provider) return;
    setProviderId(id);
    const nextModel = provider.models[0] ?? '';
    setModel(nextModel);
    try {
      localStorage.setItem(PROVIDER_KEY, id);
      localStorage.setItem(MODEL_KEY, nextModel);
    } catch {
      // ignore storage errors
    }
  }

  function chooseModel(next: string) {
    setModel(next);
    try {
      localStorage.setItem(MODEL_KEY, next);
    } catch {
      // ignore storage errors
    }
  }

  function toggleCompareTarget(id: string) {
    setCompareTargets((previous) =>
      previous.includes(id) ? previous.filter((item) => item !== id) : previous.length >= 3 ? previous : [...previous, id],
    );
  }

  function startNew() {
    setDraft('');
    setAttachment(null);
    setCompareMode(false);
    setShowList(false);
    navigate('/app');
  }

  async function ensureConversation(): Promise<ConversationRecord> {
    if (activeConversation) return activeConversation;
    const created = createConversation({
      agent,
      title: t('chat.new'),
      providerId: selectedProvider?.id ?? '',
      model: effectiveModel,
    });
    await saveConversation(created);
    setConversations((previous) => [created, ...previous]);
    setActiveId(created.id);
    return created;
  }

  async function requestAnswer(conversation: ConversationRecord, history: MessageRecord[]) {
    const payloadMessages = history
      .filter((message) => !message.meta?.offline && !message.meta?.error && message.content.trim())
      .map((message) => ({ role: message.role, content: message.content }));

    if (payloadMessages.length === 0) return;

    setBusy(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      if (compareMode && compareTargets.length >= 2) {
        const result = await api.compare({
          messages: payloadMessages,
          agent,
          locale,
          targets: compareTargets.map((id) => ({ provider: id })),
        });
        const answer = await addMessage(conversation.id, 'assistant', '', { compare: result.results });
        setMessages((previous) => [...previous, answer]);
        setUsageInfo({ used: result.usage.used, limit: result.usage.limit });
      } else {
        const result = await api.chat(
          {
            messages: payloadMessages,
            agent,
            provider: selectedProvider?.id,
            model: selectedProvider?.id === 'demo' ? undefined : effectiveModel || undefined,
            locale,
          },
          controller.signal,
        );
        const answer = await addMessage(conversation.id, 'assistant', result.answer.text, {
          providerId: result.answer.providerId,
          providerName: result.answer.providerName,
          model: result.answer.model,
          demo: result.answer.demo,
          latencyMs: result.answer.latencyMs,
          usage: result.answer.usage,
          citations: result.answer.citations,
        });
        setMessages((previous) => [...previous, answer]);
        setUsageInfo({ used: result.usage.used, limit: result.usage.limit });
        if (agent === 'search' && result.search.disabled) {
          toast(t('chat.searchDisabled'), 'info');
        }
      }
      await refreshConversations();
    } catch (error) {
      if (error instanceof ApiError && error.code === 'ABORTED') {
        toast(t('chat.stop'), 'info');
      } else {
        const text = `${t('chat.errorPrefix')}: ${describeError(error, t)}`;
        const answer = await addMessage(conversation.id, 'assistant', text, {
          error: error instanceof ApiError ? error.code : 'ERROR',
        });
        setMessages((previous) => [...previous, answer]);
      }
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  }

  async function handleSend() {
    const text = draft.trim();
    if (!text || busy) return;

    if (!online) {
      const conversation = await ensureConversation();
      const userMessage = await addMessage(conversation.id, 'user', text);
      const notice = await addMessage(conversation.id, 'assistant', '', {
        offline: true,
        pendingText: text,
      });
      setMessages((previous) => [...previous, userMessage, notice]);
      setDraft('');
      setAttachment(null);
      await refreshConversations();
      return;
    }

    const conversation = await ensureConversation();
    const filePart = attachment ? `\n\n--- ملف: ${attachment.name} ---\n${attachment.text}` : '';
    const userMessage = await addMessage(
      conversation.id,
      'user',
      `${text}${filePart}`,
      attachment ? { fileNames: [attachment.name] } : undefined,
    );
    const history = [...messages, userMessage];
    setMessages(history);
    loadedConversationRef.current = conversation.id;
    setDraft('');
    setAttachment(null);

    if (!conversation.title || conversation.title === t('chat.new')) {
      await renameConversation(conversation.id, text.slice(0, 60));
      await refreshConversations();
    }

    if (!conversationId) {
      navigate(`/app/c/${conversation.id}`, { replace: true });
    }

    await requestAnswer(conversation, history);
  }

  async function retryOffline(message: MessageRecord) {
    if (!online) {
      toast(t('chat.offlineNotice'), 'info');
      return;
    }
    const text = message.meta?.pendingText;
    if (!text || !activeConversation) return;
    await softDelete('messages', message.id);
    const history = messages.filter((item) => item.id !== message.id);
    setMessages(history);
    await requestAnswer(activeConversation, history);
  }

  async function saveAsNote(message: MessageRecord) {
    const text = message.meta?.pendingText ?? '';
    if (!text) return;
    await saveNote(createNote({ title: text.slice(0, 60), content: text }));
    toast(t('notes.saved'), 'success');
  }

  async function handleAttach(file: File) {
    setAttaching(true);
    try {
      const result = await api.extractFile(file);
      setAttachment({ name: result.name, text: result.text, truncated: result.truncated });
      toast(t('chat.fileAttached', { name: result.name }), 'success');
    } catch (error) {
      toast(describeError(error, t), 'error');
    } finally {
      setAttaching(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    await deleteConversation(deleteTarget.id);
    setDeleteTarget(null);
    await refreshConversations();
    if (deleteTarget.id === activeId) {
      navigate('/app');
    }
  }

  const filteredConversations = conversations.filter((conversation) =>
    conversation.title.toLowerCase().includes(query.trim().toLowerCase()),
  );

  const suggestions =
    locale === 'ar'
      ? [
          { agent: 'planning' as AgentId, label: 'رتّب لي خطة أسبوع منتج' },
          { agent: 'summarize' as AgentId, label: 'لخّص لي هذا النص' },
          { agent: 'writing' as AgentId, label: 'اكتب بريدًا مهنيًا قصيرًا' },
          { agent: 'search' as AgentId, label: 'ابحث عن مصادر موثوقة حول موضوع' },
        ]
      : [
          { agent: 'planning' as AgentId, label: 'Plan a productive week for me' },
          { agent: 'summarize' as AgentId, label: 'Summarise this text' },
          { agent: 'writing' as AgentId, label: 'Write a short professional email' },
          { agent: 'search' as AgentId, label: 'Find reliable sources on a topic' },
        ];

  const providerBadge = !selectedProvider ? (
    <Badge tone="danger">{t('common.notConfigured')}</Badge>
  ) : selectedProvider.kind === 'demo' ? (
    <Badge tone="gold">{t('common.demo')}</Badge>
  ) : selectedProvider.verified ? (
    <Badge tone="brand">{t('common.verified')}</Badge>
  ) : (
    <Badge tone="warn">{t('common.unverified')}</Badge>
  );

  return (
    <div className="chat-layout">
      <aside className={`conversations ${showList ? 'is-open' : ''}`} aria-label={t('chat.conversations')}>
        <div className="conversations-head">
          <h2>{t('chat.conversations')}</h2>
          <Button size="sm" icon={<Icon name="plus" size={15} />} onClick={startNew}>
            {t('chat.new')}
          </Button>
        </div>
        <div className="conversations-search">
          <Icon name="search" size={16} />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('chat.searchPlaceholder')}
            aria-label={t('chat.searchPlaceholder')}
          />
        </div>
        <div className="conversation-list">
          {filteredConversations.length === 0 ? (
            <p className="conversation-empty">{query ? t('chat.noResults') : t('chat.noConversations')}</p>
          ) : (
            filteredConversations.map((conversation) => (
              <div
                key={conversation.id}
                className={`conversation-item ${conversation.id === activeId ? 'is-active' : ''}`}
              >
                <button
                  type="button"
                  className="conversation-main"
                  onClick={() => {
                    navigate(`/app/c/${conversation.id}`);
                    setShowList(false);
                  }}
                >
                  <span className="conversation-title">{conversation.title}</span>
                  <span className="conversation-meta">
                    {agentLabel(conversation.agent, locale)} · {formatRelative(conversation.updatedAt, locale)}
                  </span>
                </button>
                <button
                  type="button"
                  className="link-button conversation-delete"
                  aria-label={t('chat.deleteConversation')}
                  title={t('chat.deleteConversation')}
                  onClick={() => setDeleteTarget(conversation)}
                >
                  <Icon name="trash" size={15} />
                </button>
              </div>
            ))
          )}
        </div>
        <div className="conversations-foot">
          <span className="local-note">
            <Icon name="lock" size={13} /> {user ? t('chat.synced') : t('chat.localOnly')}
          </span>
        </div>
      </aside>

      <section className="chat-main">
        <header className="chat-header">
          <button
            type="button"
            className="btn btn-ghost btn-icon chat-list-toggle"
            aria-label={t('chat.conversations')}
            aria-expanded={showList}
            onClick={() => setShowList((value) => !value)}
          >
            <Icon name="menu" />
          </button>
          <div className="chat-title">
            <h1>{activeConversation?.title || t('chat.new')}</h1>
            <div className="chat-sub">
              {providerBadge}
              {meta?.search.enabled ? (
                <span className="chip chip-ok">
                  <Icon name="search" size={12} /> {t('chat.searchEnabled')}
                </span>
              ) : (
                <span className="chip">
                  <Icon name="wifiOff" size={12} /> {t('chat.searchDisabled')}
                </span>
              )}
            </div>
          </div>
          <div className="chat-header-actions">
            <Button size="sm" variant="ghost" icon={<Icon name="plus" size={15} />} onClick={startNew}>
              <span className="hide-sm">{t('chat.new')}</span>
            </Button>
          </div>
        </header>

        <div className="chat-scroll" ref={scrollRef} aria-live="polite">
          {messages.length === 0 ? (
            <div className="chat-empty">
              <EmptyState
                icon={<Icon name="sparkles" size={26} />}
                title={t('chat.emptyTitle')}
                lead={t('chat.emptyLead')}
              />
              <div className="suggestions">
                {suggestions.map((suggestion) => (
                  <button
                    key={suggestion.label}
                    type="button"
                    className="suggestion"
                    onClick={() => {
                      setAgent(suggestion.agent);
                      setDraft(suggestion.label);
                    }}
                  >
                    <Icon name={AGENTS.find((item) => item.id === suggestion.agent)?.icon ?? 'sparkles'} size={15} />
                    {suggestion.label}
                  </button>
                ))}
              </div>
              {!providersLoaded ? <Spinner size={22} /> : null}
            </div>
          ) : (
            messages.map((message) => (
              <MessageBubble
                key={message.id}
                message={message}
                onRetryOffline={retryOffline}
                onSaveNote={saveAsNote}
              />
            ))
          )}
          {busy ? (
            <div className="typing" role="status">
              <span className="typing-dots" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              {t('chat.typing')}
            </div>
          ) : null}
        </div>

        <div className="composer-wrap">
          {!online ? (
            <div className="notice notice-warn compact">
              <Icon name="wifiOff" size={16} />
              <p>{t('chat.offlineNotice')}</p>
            </div>
          ) : null}

          <div className="chat-controls">
            <label className="control">
              <span>{t('chat.agent')}</span>
              <select
                className="select select-sm"
                value={agent}
                onChange={(event) => setAgent(event.target.value as AgentId)}
                disabled={busy}
              >
                {AGENTS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label[locale]}
                  </option>
                ))}
              </select>
            </label>

            {!compareMode ? (
              <>
                <label className="control">
                  <span>{t('chat.model')}</span>
                  <select
                    className="select select-sm"
                    value={selectedProvider?.id ?? ''}
                    onChange={(event) => chooseProvider(event.target.value)}
                    disabled={busy || configuredProviders.length === 0}
                  >
                    {configuredProviders.length === 0 ? <option value="">{t('common.none')}</option> : null}
                    {configuredProviders.map((provider) => (
                      <option key={provider.id} value={provider.id}>
                        {provider.name}
                      </option>
                    ))}
                  </select>
                </label>
                {selectedProvider && selectedProvider.models.length > 0 ? (
                  <label className="control">
                    <span>{t('common.model')}</span>
                    <select
                      className="select select-sm"
                      value={effectiveModel}
                      onChange={(event) => chooseModel(event.target.value)}
                      disabled={busy || selectedProvider.kind === 'demo'}
                    >
                      {selectedProvider.models.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}
              </>
            ) : null}

            <label className="control control-toggle" title={cloudProviders.length < 2 ? t('chat.compareUnavailable') : t('chat.compareHint')}>
              <span>{t('chat.compare')}</span>
              <input
                type="checkbox"
                checked={compareMode}
                disabled={cloudProviders.length < 2 || busy}
                onChange={(event) => {
                  setCompareMode(event.target.checked);
                  if (event.target.checked && compareTargets.length === 0) {
                    setCompareTargets(cloudProviders.slice(0, 2).map((provider) => provider.id));
                  }
                }}
              />
            </label>
          </div>

          {compareMode ? (
            <div className="compare-picker">
              <span className="compare-picker-label">{t('chat.compareSelect')}</span>
              {cloudProviders.length < 2 ? (
                <p className="hint">{t('chat.compareUnavailable')}</p>
              ) : (
                cloudProviders.map((provider) => (
                  <label key={provider.id} className="check-chip">
                    <input
                      type="checkbox"
                      checked={compareTargets.includes(provider.id)}
                      onChange={() => toggleCompareTarget(provider.id)}
                      disabled={busy}
                    />
                    {provider.name}
                  </label>
                ))
              )}
            </div>
          ) : null}

          <Composer
            value={draft}
            onChange={setDraft}
            onSend={handleSend}
            onStop={() => abortRef.current?.abort()}
            busy={busy}
            attachment={attachment}
            attaching={attaching}
            onAttach={handleAttach}
            onRemoveAttachment={() => setAttachment(null)}
            usageLine={
              usageInfo
                ? t('chat.messageLimit', {
                    used: formatNumber(usageInfo.used, locale),
                    limit: formatNumber(usageInfo.limit, locale),
                  })
                : undefined
            }
          />
        </div>
      </section>

      <Modal
        open={Boolean(deleteTarget)}
        title={t('chat.deleteConversation')}
        closeLabel={t('common.close')}
        onClose={() => setDeleteTarget(null)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
              {t('common.cancel')}
            </Button>
            <Button variant="danger" onClick={confirmDelete} icon={<Icon name="trash" size={15} />}>
              {t('common.delete')}
            </Button>
          </>
        }
      >
        <p>{t('chat.deleteConfirm')}</p>
      </Modal>
    </div>
  );
}
