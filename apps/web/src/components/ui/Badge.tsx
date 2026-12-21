import type { ReactNode } from 'react';

type Tone = 'brand' | 'muted' | 'warn' | 'danger' | 'gold' | 'ok';

export function Badge({ children, tone = 'muted', title }: { children: ReactNode; tone?: Tone; title?: string }) {
  return (
    <span className={`badge badge-${tone}`} title={title}>
      {children}
    </span>
  );
}
