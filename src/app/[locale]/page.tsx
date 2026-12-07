import SitePage from '@/components/layout/SitePage';
import HomeExperience from '@/components/home/HomeExperience';
import type { HomeSchool } from '@/components/home/types';
import { getHomeActivities } from '@/lib/home-activities';
import { getSchools } from '@/data/schools';
import { setRouteLocale, type LocaleParams } from '@/i18n/route-locale';
import { pageMetadata } from '@/i18n/metadata';
import { getPathname } from '@/i18n/navigation';
import { Organization } from '@/components/editorial/Metadata';

export const revalidate = 3600;

export async function generateMetadata({ params }: { params: LocaleParams }) {
  return pageMetadata(setRouteLocale((await params).locale), '/');
}

export default async function Home({ params }: { params: LocaleParams }) {
  const locale = setRouteLocale((await params).locale);
  const href = (p: string) => getPathname({ locale, href: p });

  const [activities, rawSchools] = await Promise.all([
    getHomeActivities(locale),
    Promise.resolve(getSchools(locale)),
  ]);

  const upcoming = activities.filter((a) => a.upcoming).reverse();
  const programme = upcoming.length ? upcoming.slice(0, 3) : activities.slice(0, 2);
  const schools: HomeSchool[] = rawSchools.map((s) => ({
    ...s,
    href: href('/schools/' + s.id),
  }));

  return (
    <SitePage locale={locale} path="/">
      <Organization locale={locale} />
      <HomeExperience
        locale={locale}
        activities={activities}
        programme={programme}
        hasUpcoming={upcoming.length > 0}
        schools={schools}
        libraryHref={href('/activities-library')}
      />
    </SitePage>
  );
}
