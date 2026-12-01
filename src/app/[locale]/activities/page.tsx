import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import { getActivitySummaries } from '@/lib/content';
import ActivityCard from '@/components/ActivityCard';
import ActivityArchiveClient from './ActivityArchiveClient';
import { setRouteLocale, type LocaleParams } from '@/i18n/route-locale';
import { pageMetadata } from '@/i18n/metadata';

const archiveSizes = '(max-width: 640px) calc(50vw - 17px), (max-width: 767px) 182px, (max-width: 1023px) 224px, (max-width: 1279px) 310px, (max-width: 1535px) 395px, 480px';

export async function generateMetadata({ params }: { params: LocaleParams }) {
  const locale = setRouteLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: 'activities' });
  return pageMetadata(locale, '/activities', { title: t('pageTitle') });
}

export default async function ActivitiesPage({ params }: { params: LocaleParams }) {
  const locale = setRouteLocale((await params).locale);
  const [t, { activities: activityMessages }, activities] = await Promise.all([
    getTranslations({ locale, namespace: 'activities' }),
    getMessages({ locale }),
    getActivitySummaries(),
  ]);

  const categoryCounts = new Map<string, number>();
  const yearSet = new Set<string>();

  for (const activity of activities) {
    if (activity.category) {
      categoryCounts.set(activity.category, (categoryCounts.get(activity.category) ?? 0) + 1);
    }
    const year = activity.date.slice(0, 4);
    if (/^\d{4}$/.test(year)) yearSet.add(year);
  }

  const categories = Array.from(categoryCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh'))
    .map(([name, count]) => ({ name, count }));

  const years = Array.from(yearSet).sort((a, b) => b.localeCompare(a));
  const learnMore = t('learnMore');

  const items = activities.map((activity, index) => ({
    slug: activity.slug,
    category: activity.category,
    year: activity.date.slice(0, 4),
    view: (
      <div className="mb-4 sm:mb-8 activity-masonry-item" key={activity.slug}>
        <ActivityCard
          activity={activity}
          index={index}
          locale={locale}
          learnMore={learnMore}
          sizes={archiveSizes}
          loading={index >= 3 ? 'lazy' : index === 0 ? 'preload' : 'eager'}
        />
      </div>
    ),
  }));

  return (
    <div className="container mx-auto px-4 py-8 sm:py-10 activity-archive max-w-7xl">
      <header className="mb-8 sm:mb-10 text-center max-w-2xl mx-auto">
        <h1 className="text-3xl sm:text-4xl font-bold text-brand-red dark:text-red-400 tracking-tight mb-3">
          {t('pageTitle')}
        </h1>
        <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400 leading-relaxed [text-wrap:balance]">
          {t('pageSubtitle')}
        </p>
      </header>

      {activities.length ? (
        <NextIntlClientProvider messages={{ activities: activityMessages }}>
          <ActivityArchiveClient items={items} categories={categories} years={years} />
        </NextIntlClientProvider>
      ) : (
        <div className="text-center py-12 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
          <h2 className="text-2xl text-gray-600 dark:text-gray-400 mb-4">{t('noActivities')}</h2>
          <p className="text-gray-500 dark:text-gray-400">{t('noActivitiesHint')}</p>
        </div>
      )}
    </div>
  );
}
