import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Icon } from '../components/Icon';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/PageHeader';
import { useToast } from '../context/ToastContext';
import { useI18n } from '../i18n';
import { createProject, deleteProject, listProjects, listTasks, saveProject } from '../lib/repo';
import type { ProjectRecord, TaskRecord } from '../lib/localDb';

const COLORS = ['#0d7a63', '#2b6cb0', '#b7791f', '#9b2c2c', '#6b46c1', '#2c7a7b'];

export function ProjectsPage() {
  const { t } = useI18n();
  const { toast } = useToast();
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(COLORS[0]!);
  const [deleteTarget, setDeleteTarget] = useState<ProjectRecord | null>(null);

  const load = useCallback(async () => {
    const [projectRows, taskRows] = await Promise.all([listProjects(), listTasks()]);
    setProjects(projectRows);
    setTasks(taskRows);
  }, []);

  useEffect(() => {
    void load();
    const handler = () => void load();
    window.addEventListener('rifd:local-change', handler);
    return () => window.removeEventListener('rifd:local-change', handler);
  }, [load]);

  async function addProject(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    await saveProject(createProject({ name, description, color }));
    setName('');
    setDescription('');
    setColor(COLORS[0]!);
    toast(t('projects.created'), 'success');
    await load();
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    await deleteProject(deleteTarget.id);
    setDeleteTarget(null);
    await load();
  }

  return (
    <div className="page">
      <PageHeader title={t('projects.title')} lead={t('projects.lead')} eyebrow={t('nav.projects')} />

      <form className="project-form card" onSubmit={addProject}>
        <div className="project-form-fields">
          <input
            className="input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={t('projects.name')}
            aria-label={t('projects.name')}
            maxLength={120}
          />
          <input
            className="input"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder={t('projects.description')}
            aria-label={t('projects.description')}
            maxLength={600}
          />
        </div>
        <div className="color-picker" role="group" aria-label={t('projects.color')}>
          {COLORS.map((value) => (
            <button
              key={value}
              type="button"
              className={`color-dot ${color === value ? 'is-active' : ''}`}
              style={{ backgroundColor: value }}
              aria-label={`${t('projects.color')} ${value}`}
              aria-pressed={color === value}
              onClick={() => setColor(value)}
            />
          ))}
        </div>
        <Button type="submit" icon={<Icon name="plus" size={16} />} disabled={!name.trim()}>
          {t('projects.new')}
        </Button>
      </form>

      {projects.length === 0 ? (
        <div className="card empty-card">
          <p className="empty-text">{t('projects.empty')}</p>
        </div>
      ) : (
        <div className="project-grid">
          {projects.map((project) => {
            const count = tasks.filter((task) => task.projectId === project.id && task.status !== 'done').length;
            return (
              <article key={project.id} className="project-card">
                <span className="project-dot" style={{ backgroundColor: project.color }} aria-hidden="true" />
                <div className="project-info">
                  <h2>{project.name}</h2>
                  {project.description ? <p>{project.description}</p> : null}
                  <span className="chip">
                    <Icon name="tasks" size={12} />
                    {t('projects.tasksCount', { count })}
                  </span>
                </div>
                <button
                  type="button"
                  className="link-button"
                  aria-label={t('common.delete')}
                  onClick={() => setDeleteTarget(project)}
                >
                  <Icon name="trash" size={16} />
                </button>
              </article>
            );
          })}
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
        <p>{t('projects.deleteConfirm')}</p>
        {deleteTarget ? <p className="muted">{deleteTarget.name}</p> : null}
      </Modal>
    </div>
  );
}
