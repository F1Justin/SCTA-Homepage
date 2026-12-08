import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { getPathname } from './navigation';
import { routing, type Locale } from './routing';

export const SITE_URL = 'https://www.scta.cc';

const openGraphLocales: Record<Locale, string> = { zh: 'zh_CN', en: 'en_US', ja: 'ja_JP' };

type ShareImage = { url: string; alt?: string; width: number; height: number; type: string };

export function activityShareImage(slug: string): ShareImage {
  return { url: '/share/activities/' + encodeURIComponent(slug) + '.jpg', width: 1200, height: 630, type: 'image/jpeg' };
}

export function schoolShareImage(id: string): ShareImage {
  return { url: '/share/schools/' + id + '.jpg', width: 512, height: 512, type: 'image/jpeg' };
}

export function siteUrl(locale: Locale, pathname: string) {
  return new URL(getPathname({ locale, href: pathname }), SITE_URL).href;
}

export function alternateUrls(pathname: string) {
  return {
    ...Object.fromEntries(routing.locales.map((locale) => [locale, siteUrl(locale, pathname)])),
    'x-default': siteUrl(routing.defaultLocale, pathname),
  };
}

export async function pageMetadata(
  locale: Locale,
  pathname: string,
  options: {
    title?: string;
    description?: string;
    image?: string | ShareImage;
    hidden?: boolean;
    filtered?: boolean;
    types?: NonNullable<Metadata['alternates']>['types'];
  } = {},
): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: 'metadata' });
  const siteName = t('siteName');
  const title = options.title ? `${options.title} | ${siteName}` : t('title');
  const description = options.description || t('description');
  const canonical = siteUrl(locale, pathname);
  const art = options.image || undefined;
  const image = typeof art === 'string'
    ? { url: art, alt: options.title ?? siteName }
    : art
      ? { alt: options.title ?? siteName, ...art }
      : { url: '/icons/scta-share.png', width: 1200, height: 630, type: 'image/png', alt: siteName };
  const card = 'width' in image && image.width === image.height ? 'summary' : 'summary_large_image';

  return {
    title,
    description,
    alternates: { canonical, languages: alternateUrls(pathname), types: options.types },
    openGraph: {
      type: 'website',
      url: canonical,
      locale: openGraphLocales[locale],
      alternateLocale: routing.locales
        .filter((other) => other !== locale)
        .map((other) => openGraphLocales[other]),
      siteName,
      title,
      description,
      images: [image],
    },
    twitter: { card, title, description, images: [image] },
    ...(options.hidden && { robots: { index: false, follow: false } }),
    ...(options.filtered && { robots: { index: false, follow: true } }),
  };
}
