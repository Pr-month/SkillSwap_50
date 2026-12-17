import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { CatalogUI } from './ui/catalogUI';
import { useSelector } from '@/services/store/store';
import { selectCatalogItems } from '@/services/selectors/catalogSelectors';
import { User } from '@/entities/user/model/types';
import { UserSection } from '../userSection/userSection';
import styles from './catalog.module.css';
import { selectLikedItems } from '@/services/selectors/likeSelectors';
import useFilteredUsers from '@/shared/hooks/useFilterCatalog';
import { useExchange } from '@/shared/hooks/useExchange';
import { getCatalogSkillsApi } from '@/api/skillSwapApi';
import type { CatalogSkill } from '@/api/skillSwapApi';

type CategorySection = {
  title: string;
  users: User[];
  showAllButton?: boolean;
  onShowAll?: () => void;
};

const PAGE_LIMIT = 9;

export type ProfileCategory = 'popular' | 'new' | 'ideas' | 'recommended' | 'match';

const Catalog: React.FC<{ isAuthenticated: boolean; isFiltered: boolean }> = ({
  isAuthenticated,
  isFiltered,
}) => {
  const [currentCategory, setCurrentCategory] = useState<ProfileCategory | null>(null);
  const allUsers = useSelector(selectCatalogItems) as User[];
  const likedItems = useSelector(selectLikedItems);
  const filteredUsers = useFilteredUsers() as User[];
  const { hasSentRequest } = useExchange();
  const currentUser = useSelector(state => state.authUser.data);

  // Пагинация навыков для секции «Рекомендуем» — без локальных моков.
  const [recommendedSkills, setRecommendedSkills] = useState<CatalogSkill[]>([]);
  const [skillsTotal, setSkillsTotal] = useState<number | null>(null);
  const [skillsLoading, setSkillsLoading] = useState(true);
  const [skillsError, setSkillsError] = useState<string | null>(null);
  const nextOffsetRef = useRef(0);
  const totalRef = useRef<number | null>(null);
  const requestRef = useRef<AbortController | null>(null);

  const handleLoadMore = useCallback(async () => {
    // Не отправляем параллельные запросы и не запрашиваем страницы за total.
    if (requestRef.current) return;
    if (totalRef.current !== null && nextOffsetRef.current >= totalRef.current) return;

    const controller = new AbortController();
    requestRef.current = controller;
    setSkillsLoading(true);
    setSkillsError(null);

    try {
      const page = await getCatalogSkillsApi(nextOffsetRef.current, PAGE_LIMIT, controller.signal);
      if (controller.signal.aborted) return;

      // Смещение считаем по ответу сервера, а не по числу уникальных карточек.
      nextOffsetRef.current += page.skills.length;
      totalRef.current = page.total;
      setSkillsTotal(page.total);
      setRecommendedSkills(previous => {
        const seen = new Set(previous.map(skill => skill.id));
        const nextSkills = page.skills.filter(skill => {
          if (seen.has(skill.id)) return false;
          seen.add(skill.id);
          return true;
        });
        return [...previous, ...nextSkills];
      });

      // Пустая страница до достижения total не должна скрывать кнопку повтора.
      if (page.skills.length === 0 && nextOffsetRef.current < page.total) {
        setSkillsError('Сервер не вернул следующую страницу навыков. Повторите запрос.');
      }
    } catch (reason) {
      if (!controller.signal.aborted) {
        setSkillsError(reason instanceof Error ? reason.message : 'Ошибка загрузки навыков');
      }
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        setSkillsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void handleLoadMore();
    return () => {
      requestRef.current?.abort();
      requestRef.current = null;
    };
  }, [handleLoadMore]);

  const hasMoreSkills = skillsTotal === null || nextOffsetRef.current < skillsTotal;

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
      match: currentUser ? usersToCategorize.filter(user => hasSentRequest(user._id)) : [],

      // "Популярное" - пользователи с лайками
      popular: usersToCategorize.filter(user => likedItems[user._id]),

      // "Новое" - 9 самых новых по дате создания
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
        return allUsers;
    }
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
    ];

    return {
      sections,
      recommendedSkills,
      onLoadMoreRecommended: () => void handleLoadMore(),
      hasMoreRecommended: hasMoreSkills,
      isLoadingRecommended: skillsLoading,
      recommendedError: skillsError,
    };
  };

  // Режим просмотра секции
  if (displayMode !== 'default') {
    const currentUsers = getCurrentUsers();
    const shouldRenderEmpty = currentUsers.length === 0;

    return (
      <div className={styles.catalog}>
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
