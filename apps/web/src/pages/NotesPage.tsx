import { useEffect, useMemo, useState } from 'react';
import { Icon } from '../components/Icon';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/PageHeader';
import { useToast } from '../context/ToastContext';
import { useI18n } from '../i18n';
import { formatRelative } from '../lib/format';
import { createNote, deleteNote, listNotes, saveNote } from '../lib/repo';
import type { NoteRecord } from '../lib/localDb';

function parseTags(raw: string): string[] {
  return raw
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean)
    .slice(0, 8);
}

export function NotesPage() {
  const { t, locale } = useI18n();
  const { toast } = useToast();
  const [notes, setNotes] = useState<NoteRecord[]>([]);
  const [active, setActive] = useState<NoteRecord | null>(null);
  const [draft, setDraft] = useState({ title: '', content: '', tags: '' });
  const [query, setQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<NoteRecord | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void listNotes().then(setNotes);
  }, []);

  useEffect(() => {
    if (!active) return;
    const tags = parseTags(draft.tags);
    const changed =
      draft.title !== active.title ||
      draft.content !== active.content ||
      tags.join(',') !== active.tags.join(',');
    if (!changed) return;

    const timeout = window.setTimeout(async () => {
      setSaving(true);
      const saved: NoteRecord = {
        ...active,
        title: draft.title.trim() || t('notes.title'),
        content: draft.content,
        tags,
      };
      await saveNote(saved);
      setActive(saved);
      setNotes(await listNotes());
      setSaving(false);
    }, 700);

    return () => window.clearTimeout(timeout);
  }, [draft, active, t]);

  async function openNote(note: NoteRecord) {
    setActive(note);
    setDraft({ title: note.title, content: note.content, tags: note.tags.join(', ') });
  }

  async function newNote() {
    const note = createNote({ title: '', content: '' });
    await saveNote(note);
    const list = await listNotes();
    setNotes(list);
    const created = list.find((item) => item.id === note.id) ?? note;
    setActive(created);
    setDraft({ title: '', content: '', tags: '' });
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    await deleteNote(deleteTarget.id);
    setDeleteTarget(null);
    if (active?.id === deleteTarget.id) {
      setActive(null);
      setDraft({ title: '', content: '', tags: '' });
    }
    setNotes(await listNotes());
    toast(t('common.saved'), 'info');
  }

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return notes;
    return notes.filter(
      (note) =>
        note.title.toLowerCase().includes(term) ||
        note.content.toLowerCase().includes(term) ||
        note.tags.some((tag) => tag.toLowerCase().includes(term)),
    );
  }, [notes, query]);

  return (
    <div className="page">
      <PageHeader
        title={t('notes.title')}
        lead={t('notes.lead')}
        eyebrow={t('nav.notes')}
        actions={
          <Button icon={<Icon name="plus" size={16} />} onClick={newNote}>
            {t('notes.new')}
          </Button>
        }
      />

      <div className={`notes-layout ${active ? 'has-active' : ''}`}>
        <aside className="notes-list" aria-label={t('notes.title')}>
          <div className="search-box">
            <Icon name="search" size={16} />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('notes.search')}
              aria-label={t('notes.search')}
            />
          </div>
          <div className="notes-items">
            {filtered.length === 0 ? (
              <p className="conversation-empty">{t('notes.empty')}</p>
            ) : (
              filtered.map((note) => (
                <button
                  key={note.id}
                  type="button"
                  className={`note-item ${active?.id === note.id ? 'is-active' : ''}`}
                  onClick={() => openNote(note)}
                >
                  <strong>{note.title || t('notes.title')}</strong>
                  <span>{note.content.slice(0, 80) || '—'}</span>
                  <small>{formatRelative(note.updatedAt, locale)}</small>
                </button>
              ))
            )}
          </div>
        </aside>

        <section className="note-editor">
          {active ? (
            <>
              <div className="note-editor-head">
                <button type="button" className="btn btn-ghost btn-sm note-back" onClick={() => setActive(null)}>
                  <Icon name="arrowLeft" size={16} />
                  {t('common.back')}
                </button>
                <span className="note-status">
                  {saving ? t('common.loading') : t('notes.autosaved')}
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm btn-icon"
                  aria-label={t('common.delete')}
                  onClick={() => setDeleteTarget(active)}
                >
                  <Icon name="trash" size={16} />
                </button>
              </div>
              <input
                className="note-title-input"
                value={draft.title}
                onChange={(event) => setDraft((previous) => ({ ...previous, title: event.target.value }))}
                placeholder={t('notes.titlePlaceholder')}
                aria-label={t('notes.titlePlaceholder')}
                maxLength={160}
              />
              <textarea
                className="note-content-input"
                value={draft.content}
                onChange={(event) => setDraft((previous) => ({ ...previous, content: event.target.value }))}
                placeholder={t('notes.contentPlaceholder')}
                aria-label={t('notes.contentPlaceholder')}
              />
              <input
                className="input note-tags-input"
                value={draft.tags}
                onChange={(event) => setDraft((previous) => ({ ...previous, tags: event.target.value }))}
                placeholder={t('notes.tags')}
                aria-label={t('notes.tags')}
              />
            </>
          ) : (
            <div className="note-editor-empty">
              <Icon name="notes" size={26} />
              <p>{t('notes.empty')}</p>
              <Button variant="secondary" size="sm" onClick={newNote} icon={<Icon name="plus" size={15} />}>
                {t('notes.new')}
              </Button>
            </div>
          )}
        </section>
      </div>

      <Modal
        open={Boolean(deleteTarget)}
        title={t('common.delete')}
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
        <p>{t('notes.deleteConfirm')}</p>
        {deleteTarget ? <p className="muted">{deleteTarget.title}</p> : null}
      </Modal>
    </div>
  );
}
