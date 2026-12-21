import type { ReactNode } from 'react';

export function EmptyState({ icon, title, lead, action }: { icon?: ReactNode; title: string; lead?: string; action?: ReactNode }) {
  return (
    <div className="empty">
      {icon ? <div className="empty-icon">{icon}</div> : null}
      <h3>{title}</h3>
      {lead ? <p>{lead}</p> : null}
      {action ? <div className="empty-action">{action}</div> : null}
    </div>
  );
}
