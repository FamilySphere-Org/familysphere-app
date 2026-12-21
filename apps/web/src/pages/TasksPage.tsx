import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Icon } from '../components/Icon';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/PageHeader';
import { useI18n, type DictKey } from '../i18n';
import { useToast } from '../context/ToastContext';
import { formatDate, todayISO } from '../lib/format';
import { createTask, deleteTask, listProjects, listTasks, saveTask, setTaskStatus } from '../lib/repo';
import type { ProjectRecord, TaskPriority, TaskRecord, TaskStatus } from '../lib/localDb';

const STATUS_ORDER: TaskStatus[] = ['todo', 'doing', 'done'];

export function TasksPage() {
  const { t, locale } = useI18n();
  const { toast } = useToast();
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('normal');
  const [projectId, setProjectId] = useState('');
  const [filter, setFilter] = useState<'all' | TaskStatus>('all');
  const [query, setQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<TaskRecord | null>(null);

  const load = useCallback(async () => {
    const [taskRows, projectRows] = await Promise.all([listTasks(), listProjects()]);
    setTasks(taskRows);
    setProjects(projectRows);
  }, []);

  useEffect(() => {
    void load();
    const handler = () => void load();
    window.addEventListener('rifd:local-change', handler);
    return () => window.removeEventListener('rifd:local-change', handler);
  }, [load]);

  const visible = useMemo(
    () =>
      tasks.filter(
        (task) =>
          (filter === 'all' || task.status === filter) &&
          (!query.trim() || task.title.toLowerCase().includes(query.trim().toLowerCase())),
      ),
    [tasks, filter, query],
  );

  const grouped = useMemo(
    () => STATUS_ORDER.map((status) => ({ status, items: visible.filter((task) => task.status === status) })),
    [visible],
  );

  async function addTask(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    await saveTask(
      createTask({
        title,
        dueDate: dueDate || undefined,
        priority,
        projectId: projectId || undefined,
      }),
    );
    setTitle('');
    setDueDate('');
    setPriority('normal');
    toast(t('tasks.added'), 'success');
    await load();
  }

  async function cycleStatus(task: TaskRecord) {
    const next: TaskStatus = task.status === 'todo' ? 'doing' : task.status === 'doing' ? 'done' : 'todo';
    await setTaskStatus(task.id, next);
    await load();
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    await deleteTask(deleteTarget.id);
    setDeleteTarget(null);
    toast(t('tasks.deleted'), 'info');
    await load();
  }

  function projectName(id?: string): string | null {
    if (!id) return null;
    return projects.find((project) => project.id === id)?.name ?? null;
  }

  const today = todayISO();

  return (
    <div className="page">
      <PageHeader title={t('tasks.title')} lead={t('tasks.lead')} eyebrow={t('nav.tasks')} />

      <Card className="task-form-card">
        <form className="task-form" onSubmit={addTask}>
          <input
            className="input"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder={t('tasks.placeholder')}
            aria-label={t('tasks.placeholder')}
            maxLength={200}
          />
          <input
            className="input"
            type="date"
            value={dueDate}
            onChange={(event) => setDueDate(event.target.value)}
            aria-label={t('tasks.due')}
          />
          <select
            className="select"
            value={priority}
            onChange={(event) => setPriority(event.target.value as TaskPriority)}
            aria-label={t('tasks.priority.normal')}
          >
            <option value="low">{t('tasks.priority.low')}</option>
            <option value="normal">{t('tasks.priority.normal')}</option>
            <option value="high">{t('tasks.priority.high')}</option>
          </select>
          <select
            className="select"
            value={projectId}
            onChange={(event) => setProjectId(event.target.value)}
            aria-label={t('tasks.project')}
          >
            <option value="">{t('tasks.noProject')}</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
          <Button type="submit" icon={<Icon name="plus" size={16} />} disabled={!title.trim()}>
            {t('tasks.new')}
          </Button>
        </form>
      </Card>

      <div className="toolbar">
        <div className="filter-tabs" role="group" aria-label={t('tasks.filterAll')}>
          <button
            type="button"
            className={`filter-tab ${filter === 'all' ? 'is-active' : ''}`}
            aria-pressed={filter === 'all'}
            onClick={() => setFilter('all')}
          >
            {t('tasks.filterAll')}
            <span className="count">{tasks.length}</span>
          </button>
          {STATUS_ORDER.map((status) => (
            <button
              key={status}
              type="button"
              className={`filter-tab ${filter === status ? 'is-active' : ''}`}
              aria-pressed={filter === status}
              onClick={() => setFilter(status)}
            >
              {t(`tasks.status.${status}` as DictKey)}
              <span className="count">{tasks.filter((task) => task.status === status).length}</span>
            </button>
          ))}
        </div>
        <div className="search-box">
          <Icon name="search" size={16} />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('tasks.searchPlaceholder')}
            aria-label={t('tasks.searchPlaceholder')}
          />
        </div>
      </div>

      {tasks.length === 0 ? (
        <Card className="empty-card">
          <p className="empty-text">{t('tasks.empty')}</p>
        </Card>
      ) : (
        <div className="board">
          {grouped.map((group) => (
            <section key={group.status} className="board-col" aria-label={t(`tasks.status.${group.status}` as DictKey)}>
              <header className="board-head">
                <h2>{t(`tasks.status.${group.status}` as DictKey)}</h2>
                <span className="count">{group.items.length}</span>
              </header>
              {group.items.length === 0 ? <p className="board-empty">—</p> : null}
              {group.items.map((task) => {
                const overdue = Boolean(task.dueDate && task.dueDate < today && task.status !== 'done');
                return (
                  <article key={task.id} className={`task-card ${task.status === 'done' ? 'is-done' : ''}`}>
                    <div className="task-row">
                      <button
                        type="button"
                        className={`task-check ${task.status === 'done' ? 'is-checked' : ''}`}
                        aria-label={task.status === 'done' ? t('tasks.reopen') : t('tasks.markDone')}
                        aria-pressed={task.status === 'done'}
                        onClick={() => cycleStatus(task)}
                      >
                        {task.status === 'done' ? <Icon name="check" size={13} /> : null}
                      </button>
                      <div className="task-body">
                        <h3>{task.title}</h3>
                        {task.notes ? <p className="task-notes">{task.notes}</p> : null}
                        <div className="task-meta">
                          {task.dueDate ? (
                            <span className={`chip ${overdue ? 'chip-danger' : ''}`}>
                              <Icon name="clock" size={12} />
                              {formatDate(task.dueDate, locale)}
                              {overdue ? ` · ${t('tasks.overdue')}` : ''}
                            </span>
                          ) : null}
                          {projectName(task.projectId) ? (
                            <span className="chip">
                              <Icon name="projects" size={12} />
                              {projectName(task.projectId)}
                            </span>
                          ) : null}
                          <Badge tone={task.priority === 'high' ? 'danger' : task.priority === 'low' ? 'muted' : 'brand'}>
                            {t(`tasks.priority.${task.priority}` as DictKey)}
                          </Badge>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="link-button task-delete"
                        aria-label={t('common.delete')}
                        onClick={() => setDeleteTarget(task)}
                      >
                        <Icon name="trash" size={15} />
                      </button>
                    </div>
                    {task.status !== 'done' ? (
                      <button type="button" className="task-status-btn" onClick={() => cycleStatus(task)}>
                        {task.status === 'todo' ? t('tasks.status.doing') : t('tasks.markDone')}
                        <Icon name="arrowLeft" size={13} />
                      </button>
                    ) : null}
                  </article>
                );
              })}
            </section>
          ))}
        </div>
      )}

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
        <p>{t('tasks.deleteConfirm')}</p>
        {deleteTarget ? <p className="muted">{deleteTarget.title}</p> : null}
      </Modal>
    </div>
  );
}
