import { NextResponse, type NextRequest } from 'next/server';
import { editorial } from './i18n/editorial';
import { documentPaths } from './lib/document-paths';

export function middleware(request: NextRequest) {
  const segments = request.nextUrl.pathname.split('/').filter(Boolean);
  const prefix = segments[0];
  const locale = prefix === 'en' || prefix === 'ja' ? prefix : 'zh';
  if (prefix === locale) segments.shift();
  let decoded: string[] = [];
  try {
    decoded = segments.map(decodeURIComponent);
  } catch {
    // An undecodable segment never identifies a document.
  }
  if (
    decoded.length === segments.length &&
    decoded.every(segment => !/[\\/]/.test(segment)) &&
    documentPaths.has('/' + decoded.join('/'))
  ) {
    const localized = locale === 'zh' ? decoded : [locale, ...decoded];
    const pathname = '/' + localized.map(encodeURIComponent).join('/');
    if (pathname === request.nextUrl.pathname) return NextResponse.next();
    const canonical = request.nextUrl.clone();
    canonical.pathname = pathname;
    return NextResponse.redirect(canonical, 308);
  }
  const root = locale === 'zh' ? '' : '/' + locale;
  const t = editorial[locale];
  return new NextResponse(
    `<!doctype html><html lang="${locale}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>${t.notFound} - SCTA</title>
<link rel="icon" href="/icons/favicon-32x32.png"><link rel="stylesheet" href="/error-page.css"></head>
<body><header><a href="${root || '/'}" aria-label="SCTA - ${t.home}"><img src="/icons/scta-mark.webp" width="33" height="44" alt="">SCTA</a>
<nav aria-label="${t.language}"><a lang="zh" href="/">中文</a><a lang="en" href="/en">English</a><a lang="ja" href="/ja">日本語</a></nav></header>
<main><p class="code">404</p><h1>${t.notFound}</h1><p>${t.notFoundHint}</p>
<nav><a href="${root}/activities">${t.archive}</a><a href="${root || '/'}">${t.home}</a></nav></main></body></html>`,
    {
      status: 404,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Language': locale,
        'X-Robots-Tag': 'noindex',
      },
    },
  );
}

export const config = { matcher: ['/((?!_next/|_vercel/|api/|.well-known/|.*\\.(?:avif|webp|jpe?g|png|gif|ico|svg|pdf|woff2?|ttf|css|js|json|xml|ics|txt|webmanifest|bin)$).*)'] };
