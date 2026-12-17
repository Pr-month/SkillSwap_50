import React from 'react';
import styles from '../catalog.module.css';
import { UserSection } from '@/widgets/userSection/userSection';
import { User } from '@/entities/user/model/types';
import type { CatalogSkill } from '@/api/skillSwapApi';
import { Button } from '@/shared/ui/button/button';
import sectionStyles from '@/widgets/userSection/ui/userSection.module.css';
import cardStyles from '@/widgets/userCard/userCard.module.css';
//import CatalogCategory from '@/widgets/catalogCategory/fake/catalogCategory';

// Типы можно оставить как есть или упростить, если компонент всегда получает все пропсы
interface CategorySection {
  title: string;
  users: User[];
  showAllButton?: boolean;
  onShowAll?: () => void;
}

// Этот компонент должен просто получать все нужные данные и коллбэки как props
// и не хранить собственное состояние.
export type CatalogUIProps = {
  sections: CategorySection[];
  onLoadMoreRecommended: () => void; // Коллбэк для загрузки "Рекомендуем"
  hasMoreRecommended: boolean; // Есть ли еще данные для "Рекомендуем"
  isLoadingRecommended: boolean; // Идет ли загрузка "Рекомендуем"
  recommendedSkills?: CatalogSkill[];
  recommendedError?: string | null;
};

/**
 * "Глупый" компонент UI для каталога.
 * Не содержит логики загрузки данных, а только получает их через props.
 */
export const CatalogUI: React.FC<CatalogUIProps> = ({
  sections,
  onLoadMoreRecommended,
  hasMoreRecommended,
  isLoadingRecommended,
  recommendedSkills,
  recommendedError,
}) => (
  <div className={styles.catalog}>
    {sections.map(section => {
      // Определяем, является ли текущая секция той самой, с бесконечной прокруткой
      const isRecommended = section.title === 'Рекомендуем';

      return (
        <UserSection
          key={section.title}
          title={section.title}
          users={section.users}
          showAllButton={section.showAllButton}
          onShowAll={section.onShowAll}
          // Пропсы для бесконечной прокрутки передаем только нужной категории
          isRecommended={isRecommended}
          onLoadMore={isRecommended ? onLoadMoreRecommended : undefined}
          hasMore={isRecommended ? hasMoreRecommended : false}
          loading={isRecommended ? isLoadingRecommended : false}
        />
      );
    })}
    {recommendedSkills !== undefined && (
      <section className={sectionStyles.category} aria-label="Рекомендуем">
        <div className={sectionStyles.categoryHeader}>
          <h1>Рекомендуем</h1>
        </div>
        <div className={sectionStyles.usersGrid}>
          {recommendedSkills.map(skill => (
            <article key={skill.id} className={cardStyles.cardContainer}>
              <div className={cardStyles.headerCard}>
                {skill.skillImages?.[0] && (
                  <img
                    src={skill.skillImages[0]}
                    alt={skill.name}
                    className={cardStyles.image}
                  />
                )}
                <div className={cardStyles.userInfo}>
                  <p className={cardStyles.userName}>{skill.name}</p>
                </div>
              </div>
              {skill.description && (
                <div className={cardStyles.bodyCard}>
                  <p className={cardStyles.pointCard}>{skill.description}</p>
                </div>
              )}
            </article>
          ))}
        </div>
        {recommendedSkills.length === 0 && !isLoadingRecommended && !recommendedError && (
          <p>Пока нет доступных навыков.</p>
        )}
        {recommendedError && <p role="alert">{recommendedError}</p>}
        {hasMoreRecommended && (
          <div className={sectionStyles.customButton}>
            <Button
              type="secondary"
              onClick={onLoadMoreRecommended}
              disabled={isLoadingRecommended}
            >
              {isLoadingRecommended ? 'Загрузка...' : 'Показать ещё'}
            </Button>
          </div>
        )}
      </section>
    )}
  </div>
);
