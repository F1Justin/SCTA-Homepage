import type { ReactNode } from 'react';
import type { Locale } from '@/i18n/routing';
import AppHeader from './AppHeader';

export default function SitePage({
  locale,
  path,
  query,
  children,
}: {
  locale: Locale;
  path: string;
  query?: Record<string, string | string[] | undefined>;
  children: ReactNode;
}) {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(query ?? {})) {
    if (typeof value === 'string') params.append(name, value);
    else value?.forEach((item) => params.append(name, item));
  }
  const search = params.size ? '?' + params.toString() : '';
  return (
    <>
      <AppHeader locale={locale} path={path} search={search} />
      <main id="main" tabIndex={-1}>
        {children}
      </main>
    </>
  );
}
