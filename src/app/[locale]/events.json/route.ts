import { setRouteLocale, type LocaleParams } from '@/i18n/route-locale';
import { eventsGraph } from '@/lib/public-events';
import { routing } from '@/i18n/routing';

export const dynamic = 'force-static';
export const dynamicParams = false;
export function generateStaticParams() {
  return routing.locales.map(locale => ({ locale }));
}

export async function GET(_request: Request, { params }: { params: LocaleParams }) {
  const locale = setRouteLocale((await params).locale);
  return new Response(JSON.stringify(await eventsGraph(locale)), {
    headers: {
      'Content-Type': 'application/ld+json; charset=utf-8',
      'Content-Language': locale,
      'X-Robots-Tag': 'noindex',
    },
  });
}
