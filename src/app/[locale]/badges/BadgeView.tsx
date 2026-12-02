'use client';

import { Link } from '@/i18n/navigation';
import { useTranslations } from 'next-intl';
import type { CSSProperties } from 'react';
import Image from 'next/image';

const badgeDesigns = [
  {
    id: 'tongji',
    color: '#1a4b9c',
    secondaryColor: '#e2c053',
    logoPath: '/School-Logos/同济大学.webp',
  },
  {
    id: 'fudan',
    color: '#8C1515',
    secondaryColor: '#38B2A6',
    logoPath: '/School-Logos/复旦大学.webp',
  },
  {
    id: 'sjtuc',
    color: '#003876',
    secondaryColor: '#c53330',
    logoPath: '/School-Logos/上海交通大学.webp',
  },
] as const;

export default function BadgesPage() {
  const t = useTranslations('badges');
  const badges = badgeDesigns.map(design => ({
    ...design,
    schoolName: t(`${design.id}.school`),
    name: t(`${design.id}.name`),
    description: t(`${design.id}.description`),
  }));

  return (
    <div className="badge-collection min-h-screen bg-black text-white flex flex-col">
      <header className="py-6 px-8 border-b border-gray-800">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <Link href="/" className="text-lg font-semibold text-green-400 flex items-center">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            {t('home')}
          </Link>
          <h1 className="text-2xl font-bold">{t('title')}</h1>
          <div className="badge-header-spacer w-20"></div> {/* 占位元素，保持标题居中 */}
        </div>
      </header>

      <section className="badge-collection-content flex-grow p-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <p className="text-gray-400 max-w-2xl mx-auto">
              {t('intro')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {badges.map((badge, index) => (
              <div key={badge.id} className="badge-collection-item" style={{ '--badge-delay': `${100 * index}ms` } as CSSProperties}>
                <Link href={`/badges/${badge.id}`} className="block">
                  <div className="bg-gray-900 rounded-xl overflow-hidden hover:shadow-lg hover:shadow-[#222] transition-all duration-300">
                    <div className="aspect-square relative overflow-hidden" style={{
                      background: `radial-gradient(circle at center, ${badge.color} 0%, #000000 100%)`
                    }}>
                      {/* 徽章预览 */}
                      <div
                        className="absolute inset-0 flex items-center justify-center"
                        style={{ perspective: 1000 }}
                      >
                        {/* 金属环 */}
                        <div className="w-52 h-52 relative">
                          {/* 外部金属边框 */}
                          <div className="absolute inset-0 rounded-full" style={{
                            background: `linear-gradient(135deg, ${badge.secondaryColor} 0%, #f5f5f5 25%, ${badge.secondaryColor} 50%, #f5f5f5 75%, ${badge.secondaryColor} 100%)`,
                            boxShadow: '0 10px 30px rgba(0, 0, 0, 0.3)'
                          }}></div>

                          {/* 主体背景 */}
                          <div className="absolute inset-[4px] rounded-full flex items-center justify-center" style={{
                            background: badge.color,
                            boxShadow: 'inset 0 0 15px rgba(0, 0, 0, 0.5)'
                          }}>
                            {/* 内部白色环 - 外圈 */}
                            <div className="absolute w-[85%] h-[85%] rounded-full" style={{
                              border: '3px solid rgba(255, 255, 255, 0.85)'
                            }}></div>

                            {/* 内部白色环 - 内圈 */}
                            <div className="absolute w-[65%] h-[65%] rounded-full" style={{
                              border: '1.5px solid rgba(255, 255, 255, 0.6)'
                            }}></div>

                            {/* 徽标图片 */}
                            <div className="w-[60%] h-[60%] relative z-10">
                              <Image
                                src={badge.logoPath}
                                alt={t('emblem', { name: badge.schoolName })}
                                width={100}
                                height={100}
                                className="w-full h-full object-contain"
                                style={{
                                  filter: `drop-shadow(0 2px 4px rgba(0, 0, 0, 0.5))`
                                }}
                              />
                            </div>

                            {/* 底部学校名称 */}
                            <div className="absolute inset-x-[8%] bottom-[15%] text-center leading-tight">
                              <div className="text-white text-xs font-bold">
                                {badge.schoolName}
                              </div>
                              <div className="text-white text-[0.6rem] opacity-90">
                                {badge.name}
                              </div>
                            </div>
                          </div>

                          {/* 光泽效果 */}
                          <div className="absolute inset-0 rounded-full overflow-hidden" style={{
                            background: 'linear-gradient(135deg, rgba(255,255,255,0.2) 0%, rgba(255,255,255,0) 50%, rgba(255,255,255,0.1) 100%)'
                          }}></div>
                        </div>
                      </div>

                      {/* 悬停提示 */}
                      <div className="absolute inset-0 bg-black bg-opacity-60 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity duration-300">
                        <div className="bg-black bg-opacity-70 px-4 py-2 rounded-full text-white text-sm font-medium">
                          {t('view')}
                        </div>
                      </div>
                    </div>

                    <div className="p-5">
                      <h3 className="text-lg font-bold mb-2" style={{
                        color: badge.id === 'sjtuc' ? '#f07970' : badge.secondaryColor
                      }}>{t('fullTitle', { school: badge.schoolName, name: badge.name })}</h3>
                      <p className="text-gray-400 text-sm line-clamp-3">{badge.description}</p>
                    </div>
                  </div>
                </Link>
              </div>
            ))}
          </div>

          <div className="mt-12 text-center">
            <p className="text-gray-400 text-sm">
              {t('notice')}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
