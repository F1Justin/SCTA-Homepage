import { hasLocale } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { getPathname } from '@/i18n/navigation';
import type { LocaleParams } from '@/i18n/route-locale';
import { routing } from '@/i18n/routing';

export const dynamic = 'force-static';
export const dynamicParams = false;

export function generateStaticParams() {
  return routing.locales.map(locale => ({ locale }));
}

export async function GET(_request: Request, { params }: { params: LocaleParams }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return new Response(null, { status: 404 });

  const t = await getTranslations({ locale, namespace: 'metadata' });
  return Response.json({
    id: '/',
    name: t('siteName'),
    short_name: 'SCTA',
    description: t('description'),
    lang: locale,
    start_url: getPathname({ locale, href: '/' }),
    scope: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#ffffff',
    icons: [
      { src: '/icons/icon-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
      { src: '/icons/icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
    ],
  }, { headers: { 'Content-Type': 'application/manifest+json; charset=utf-8' } });
}
