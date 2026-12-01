'use client';

import { useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import ResponsiveColumns from '@/components/ResponsiveColumns';

export interface ActivityFilterItem {
  slug: string;
  category: string;
  year: string;
  view: ReactNode;
}

interface ActivityArchiveClientProps {
  items: ActivityFilterItem[];
  categories: { name: string; count: number }[];
  years: string[];
}

export default function ActivityArchiveClient({
  items,
  categories,
  years,
}: ActivityArchiveClientProps) {
  const t = useTranslations('activities');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedYear, setSelectedYear] = useState<string | null>(null);

  const isFiltered = selectedCategory !== null || selectedYear !== null;
  const visibleItems = isFiltered
    ? items.filter(item =>
        (selectedCategory === null || item.category === selectedCategory) &&
        (selectedYear === null || item.year === selectedYear)
      )
    : items;

  const reset = () => {
    setSelectedCategory(null);
    setSelectedYear(null);
  };

  return (
    <>
      <div className="mb-8 sm:mb-10 rounded-xl border border-gray-200/80 dark:border-gray-700/80 bg-gray-50/70 dark:bg-gray-800/60 p-3.5 sm:p-4">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2" role="group" aria-label={t('filterByCategory')}>
              <button
                type="button"
                aria-pressed={selectedCategory === null}
                onClick={() => setSelectedCategory(null)}
                className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-full text-sm font-medium transition-colors duration-200 ${
                  selectedCategory === null
                    ? 'bg-brand-red text-white shadow-sm'
                    : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 hover:border-brand-red/40 dark:hover:border-red-400/50'
                }`}
              >
                <span>{t('allCategories')}</span>
                <span className={`text-xs tabular-nums ${selectedCategory === null ? 'text-white/80' : 'text-gray-400 dark:text-gray-400'}`}>
                  {items.length}
                </span>
              </button>
              {categories.map(({ name, count }) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={selectedCategory === name}
                  onClick={() => setSelectedCategory(prev => (prev === name ? null : name))}
                  className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-full text-sm font-medium transition-colors duration-200 ${
                    selectedCategory === name
                      ? 'bg-brand-red text-white shadow-sm'
                      : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 hover:border-brand-red/40 dark:hover:border-red-400/50'
                  }`}
                >
                  <span lang="zh">{name}</span>
                  <span className={`text-xs tabular-nums ${selectedCategory === name ? 'text-white/80' : 'text-gray-400 dark:text-gray-400'}`}>
                    {count}
                  </span>
                </button>
              ))}
            </div>

            <div className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 tabular-nums shrink-0 flex items-center gap-3">
              <span>
                {isFiltered
                  ? t('filteredCount', { shown: visibleItems.length, total: items.length })
                  : t('resultCount', { count: items.length })}
              </span>
              {isFiltered ? (
                <button
                  type="button"
                  onClick={reset}
                  className="text-brand-red dark:text-red-400 font-medium hover:underline underline-offset-4"
                >
                  {t('resetFilter')}
                </button>
              ) : null}
            </div>
          </div>

          {years.length > 1 ? (
            <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-gray-200/70 dark:border-gray-700/70" role="group" aria-label={t('filterByYear')}>
              <button
                type="button"
                aria-pressed={selectedYear === null}
                onClick={() => setSelectedYear(null)}
                className={`min-h-[32px] px-3 py-1 rounded-md text-xs sm:text-sm font-medium transition-colors duration-200 ${
                  selectedYear === null
                    ? 'bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900'
                    : 'text-gray-600 dark:text-gray-300 hover:bg-gray-200/70 dark:hover:bg-gray-700/70'
                }`}
              >
                {t('allYears')}
              </button>
              {years.map(year => (
                <button
                  key={year}
                  type="button"
                  aria-pressed={selectedYear === year}
                  onClick={() => setSelectedYear(prev => (prev === year ? null : year))}
                  className={`min-h-[32px] px-3 py-1 rounded-md text-xs sm:text-sm font-medium tabular-nums transition-colors duration-200 ${
                    selectedYear === year
                      ? 'bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900'
                      : 'text-gray-600 dark:text-gray-300 hover:bg-gray-200/70 dark:hover:bg-gray-700/70'
                  }`}
                >
                  {year}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {visibleItems.length === 0 ? (
        <div className="text-center py-16 rounded-xl border border-gray-200/80 dark:border-gray-700/80 bg-white dark:bg-gray-800/80">
          <p className="text-lg text-gray-600 dark:text-gray-300 mb-4">{t('noFilterMatch')}</p>
          <button
            type="button"
            onClick={reset}
            className="btn-primary text-sm"
          >
            {t('resetFilter')}
          </button>
        </div>
      ) : (
        <div className="relative">
          <ResponsiveColumns cards={visibleItems.map(item => item.view)} className="activity-masonry" />
        </div>
      )}
    </>
  );
}
