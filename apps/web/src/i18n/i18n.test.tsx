import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { I18nProvider, useI18n } from './index';

function Probe() {
  const { t, locale, setLocale, dir } = useI18n();
  return (
    <div>
      <span data-testid="dir">{dir}</span>
      <span data-testid="locale">{locale}</span>
      <span>{t('nav.chat')}</span>
      <button type="button" onClick={() => setLocale(locale === 'ar' ? 'en' : 'ar')}>
        switch
      </button>
    </div>
  );
}

describe('i18n provider', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('rifd.locale', 'ar');
    document.documentElement.dir = 'rtl';
    document.documentElement.lang = 'ar';
  });

  it('starts in Arabic with RTL and switches to English LTR', async () => {
    render(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    );

    expect(screen.getByTestId('dir')).toHaveTextContent('rtl');
    expect(screen.getByText('المحادثة')).toBeInTheDocument();
    expect(document.documentElement.dir).toBe('rtl');

    await userEvent.click(screen.getByRole('button', { name: 'switch' }));

    expect(screen.getByTestId('dir')).toHaveTextContent('ltr');
    expect(screen.getByText('Chat')).toBeInTheDocument();
    expect(document.documentElement.dir).toBe('ltr');
    expect(localStorage.getItem('rifd.locale')).toBe('en');
  });
});
