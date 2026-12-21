import { describe, expect, it } from 'vitest';
import { normalizeAction, parseAssistantContent } from './actions';

describe('assistant action blocks', () => {
  it('extracts a valid action and hides the raw block', () => {
    const raw = 'إليك خطة مختصرة.\n\n```rifd-action\n{"type":"create_task","title":"مراجعة المسوّدة","dueDate":"2026-12-24"}\n```';
    const result = parseAssistantContent(raw);
    expect(result.text).toBe('إليك خطة مختصرة.');
    expect(result.actions).toHaveLength(1);
    expect(result.actions[0]).toMatchObject({
      type: 'create_task',
      title: 'مراجعة المسوّدة',
      dueDate: '2026-12-24',
    });
  });

  it('ignores unknown action types and broken JSON', () => {
    const unknown = parseAssistantContent('نص\n```rifd-action\n{"type":"send_email","title":"x"}\n```');
    expect(unknown.actions).toHaveLength(0);
    expect(unknown.text).toBe('نص');

    const broken = parseAssistantContent('نص\n```rifd-action\n{not json}\n```');
    expect(broken.actions).toHaveLength(0);
    expect(broken.text).toBe('نص');
  });

  it('rejects malformed due dates and empty titles', () => {
    expect(normalizeAction({ type: 'create_task', title: 'x', dueDate: '24/12/2026' })?.dueDate).toBeUndefined();
    expect(normalizeAction({ type: 'create_task', title: '   ' })).toBeNull();
    expect(normalizeAction({ type: 'delete_task', title: 'x' })).toBeNull();
    expect(normalizeAction({ type: 'delete_task', title: 'x', taskId: 'task-1' })?.taskId).toBe('task-1');
  });

  it('supports multiple action blocks', () => {
    const raw = [
      'سأجهز لك الخطوات.',
      '```rifd-action',
      '{"type":"create_task","title":"مهمة أولى"}',
      '```',
      '```rifd-action',
      '{"type":"create_note","title":"ملاحظة","note":"محتوى"}',
      '```',
    ].join('\n');
    const result = parseAssistantContent(raw);
    expect(result.actions).toHaveLength(2);
    expect(result.text).toBe('سأجهز لك الخطوات.');
  });
});
