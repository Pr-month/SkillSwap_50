import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { CatalogUI } from './ui/catalogUI';
import { useSelector } from '@/services/store/store';
import { selectCatalogItems } from '@/services/selectors/catalogSelectors';
import { User } from '@/entities/user/model/types';
import { UserSection } from '../userSection/userSection';
import styles from './catalog.module.css';
import { selectLikedItems } from '@/services/selectors/likeSelectors';
import useFilteredUsers from '@/shared/hooks/useFilterCatalog';
import { useExchange } from '@/shared/hooks/useExchange';
import { getSkillsPageApi, type CatalogSkill } from '@/api/skillSwapApi';

type CategorySection = {
  title: string;
  users: User[];
  skills?: CatalogSkill[];
  showAllButton?: boolean;
  onShowAll?: () => void;
};

export type ProfileCategory = 'popular' | 'new' | 'ideas' | 'recommended' | 'match';

const Catalog: React.FC<{ isAuthenticated: boolean; isFiltered: boolean }> = ({
  isAuthenticated,
  isFiltered,
}) => {
  const [currentCategory, setCurrentCategory] = useState<ProfileCategory | null>(null);
  const allUsers = useSelector(selectCatalogItems) as User[];
  const likedItems = useSelector(selectLikedItems);
  const filteredUsers = useFilteredUsers() as User[];
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState<number | null>(null);
  const [displayedSkills, setDisplayedSkills] = useState<CatalogSkill[]>([]);
  const hasMore = total === null || displayedSkills.length < total;
  const { hasSentRequest } = useExchange();
  const currentUser = useSelector(state => state.authUser.data);

  // Автоматически определяем есть ли активная фильтрация
  const isActuallyFiltered = useMemo(() => {
    // Если есть разница между всеми и отфильтрованными пользователями
    return filteredUsers.length !== allUsers.length;
  }, [filteredUsers.length, allUsers.length]);

  // Определяем режим отображения
  const displayMode = useMemo(() => {
    if (currentCategory) return 'category';
    if (isFiltered) return 'forced-filter';
    if (isActuallyFiltered) return 'auto-filter';
    return 'default';
  }, [currentCategory, isFiltered, isActuallyFiltered]);

  // Категоризация пользователей
  const categorizedUsers = useMemo(() => {
    const usersToCategorize = displayMode === 'default' ? allUsers : filteredUsers;

    return {
      // Для "Точное соответствие" (заглушка)
      // Так как эту часть не описали достаточно, временно тут будут обобрадаться те карточки, кому мы предложили обмен
      match: currentUser ? usersToCategorize.filter(user => hasSentRequest(user.authorId ?? user._id)) : [],

      // "Популярное" - пользователи с лайками
      popular: usersToCategorize.filter(user => likedItems[user._id] || user.likes.length > 0),

      // "Новое" - 9 первых по дате (API без даты уже отсортирован по ID DESC).
      new: [...usersToCategorize]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 9),

      // "Новые идеи" - аналогично "Новое"
      ideas: [...usersToCategorize]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 9),

      // "Рекомендуем" - все пользователи
      recommended: usersToCategorize,
    };
  }, [allUsers, likedItems, displayMode, filteredUsers, currentUser, hasSentRequest]);

  // Получаем текущий набор пользователей для отображения
  const getCurrentUsers = () => {
    switch (displayMode) {
      case 'forced-filter':
      case 'auto-filter':
        return filteredUsers;
      case 'category':
        return categorizedUsers[currentCategory!];
      default:
        return categorizedUsers.recommended;
    }
  };

  // Количество карточек для загрузки
  const getItemsPerLoad = () => {
    const width = window.innerWidth;
    const columns = width < 768 ? 1 : width < 1024 ? 2 : 3;
    return Math.ceil(20 / columns) * columns;
  };

  const loadSkills = useCallback(async (offset: number, signal?: AbortSignal) => {
    setLoading(true);
    try {
      const page = await getSkillsPageApi(offset, getItemsPerLoad(), signal);
      if (signal?.aborted) return;
      setDisplayedSkills(prev => (offset === 0 ? page.skills : [...prev, ...page.skills]));
      setTotal(page.total);
    } catch (error) {
      if (!signal?.aborted) console.error('Ошибка загрузки навыков:', error);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  // Инициализация "Рекомендуем"
  useEffect(() => {
    const controller = new AbortController();
    void loadSkills(0, controller.signal);
    return () => controller.abort();
  }, [loadSkills]);

  // Подгрузка "Рекомендуем"
  const handleLoadMore = () => {
    if (loading || !hasMore) return;
    void loadSkills(displayedSkills.length);
  };

  // Заголовок для текущего режима
  const getCurrentTitle = () => {
    switch (displayMode) {
      case 'forced-filter':
      case 'auto-filter':
        return 'Подходящие предложения';
      case 'category':
        return getCategoryTitle(currentCategory!);
      default:
        return 'Рекомендуем';
    }
  };

  // Заголовки категорий
  const getCategoryTitle = (category: string): string => {
    const titles: Record<string, string> = {
      match: 'Точное соответствие',
      popular: 'Популярное',
      new: 'Новое',
      ideas: 'Новые Идеи',
      recommended: 'Рекомендуем',
    };
    return titles[category];
  };

  // Обработчики навигации (оставляем без изменений)
  const handleShowAll = (category: ProfileCategory) => {
    setCurrentCategory(category);
  };

  const handleBack = () => {
    setCurrentCategory(null);
  };

  // Подготовка данных для UI в обычном режиме
  const getDefaultUIProps = () => {
    const firstCategoryType = isAuthenticated ? 'match' : 'popular';
    const secondCategoryType = isAuthenticated ? 'ideas' : 'new';

    const sections: CategorySection[] = [
      {
        title: getCategoryTitle(firstCategoryType),
        users: categorizedUsers[firstCategoryType].slice(0, 3),
        showAllButton: true,
        onShowAll: () => handleShowAll(firstCategoryType),
      },
      {
        title: getCategoryTitle(secondCategoryType),
        users: categorizedUsers[secondCategoryType].slice(0, 3),
        showAllButton: true,
        onShowAll: () => handleShowAll(secondCategoryType),
      },
      {
        title: 'Рекомендуем',
        users: [],
        skills: displayedSkills,
        showAllButton: false,
      },
    ];

    return {
      sections,
      onLoadMoreRecommended: handleLoadMore,
      hasMoreRecommended: hasMore,
      isLoadingRecommended: loading,
    };
  };

  if (loading && allUsers.length === 0) return <p>Загрузка...</p>;
  if (error) return <p role="alert">{error}</p>;
  if (allUsers.length === 0) return <p>Нет доступных навыков.</p>;

  // Режим просмотра секции
  if (displayMode !== 'default') {
    const currentUsers = getCurrentUsers();
    const shouldRenderEmpty = currentUsers.length === 0;
    const isFilteredView = displayMode === 'auto-filter' || displayMode === 'forced-filter';

    return (
      <div className={`${styles.catalog} ${isFilteredView ? styles.catalogFiltered : ''}`}>
        {displayMode === 'category' && (
          <button onClick={handleBack} className={styles.backButton}>
            ← Назад к категориям
          </button>
        )}
        <UserSection
          title={getCurrentTitle()}
          users={shouldRenderEmpty ? [] : currentUsers}
          isFiltered={displayMode !== 'category'}
          count={getCurrentUsers().length}
          showAllButton={false}
        />
        {shouldRenderEmpty && (
          <p className={styles.emptyMessage}>Ничего не найдено. Попробуйте изменить фильтры.</p>
        )}
      </div>
    );
  }

  // Основной режим
  return <CatalogUI {...getDefaultUIProps()} />;
};

export default Catalog;
