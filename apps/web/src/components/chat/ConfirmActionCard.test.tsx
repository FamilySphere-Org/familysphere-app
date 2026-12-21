import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { ToastProvider } from '../../context/ToastContext';
import { I18nProvider } from '../../i18n';
import { clearLocalData, listAll, setLocalScope, type TaskRecord } from '../../lib/localDb';
import { ConfirmActionCard } from './ConfirmActionCard';

describe('confirm action card', () => {
  beforeEach(async () => {
    localStorage.clear();
    localStorage.setItem('rifd.locale', 'ar');
    setLocalScope('test-confirm');
    await clearLocalData();
  });

  it('creates nothing before the explicit confirmation', async () => {
    render(
      <I18nProvider>
        <ToastProvider>
          <ConfirmActionCard action={{ type: 'create_task', title: 'مراجعة الخطة' }} messageId="msg-1" index={0} />
        </ToastProvider>
      </I18nProvider>,
    );

    expect(await listAll<TaskRecord>('tasks')).toHaveLength(0);
    expect(screen.getByText('مراجعة الخطة')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /تنفيذ الإجراء/ }));

    await waitFor(() => {
      expect(document.querySelector('.action-card.is-done')).not.toBeNull();
    });
    const tasks = await listAll<TaskRecord>('tasks');
    expect(tasks).toHaveLength(1);
    expect(tasks[0]?.title).toBe('مراجعة الخطة');
  });

  it('does not execute an action the user dismissed', async () => {
    render(
      <I18nProvider>
        <ToastProvider>
          <ConfirmActionCard action={{ type: 'create_note', title: 'ملاحظة' }} messageId="msg-2" index={1} />
        </ToastProvider>
      </I18nProvider>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'ليس الآن' }));
    expect(await listAll('notes')).toHaveLength(0);
    expect(screen.queryByRole('button', { name: /تنفيذ الإجراء/ })).not.toBeInTheDocument();
  });
});
