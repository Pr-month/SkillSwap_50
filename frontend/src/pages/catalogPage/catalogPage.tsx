import React, { useEffect } from 'react';
import { FiltersPanel } from '@/widgets/filters-panel/filtersPanel';
import styles from './catalogPage.module.css';
import { skillsCategories } from '@/shared/lib/categories';
import { getCitiesApi } from '@/api/skillSwapApi';
import { setCityOptions } from '@/services/slices/filtersSlice';
import SelectedFilters from '@/shared/ui/selectedFilters/selectedFilters';
import Catalog from '@/widgets/catalog/catalog';
import RequestPanel from '@/widgets/requestPanel/requestPanel';
import { useDispatch, useSelector } from '@/services/store/store';
import { userSliceSelectors } from '@/services/slices/authSlice';
import { getSkillsErrorStatusSelector } from '@/services/slices/skillsSlice';
import ErrorPage from '@/pages/ErrorPage/ErrorPage';

export const CatalogPage: React.FC = () => {
  const dispatch = useDispatch();
  const cities = useSelector(state => state.filters.cityOptions);
  useEffect(() => {
    const controller = new AbortController();
    getCitiesApi('', controller.signal)
      .then(data => dispatch(setCityOptions(data)))
      .catch(() => {});
    return () => controller.abort();
  }, [dispatch]);
  // Получаем данные пользователя из Redux
  const user = useSelector(userSliceSelectors.selectUser);
  const skillsErrorStatus = useSelector(getSkillsErrorStatusSelector);

  // isAuthenticated = true, если user не null
  const isAuthenticated = Boolean(user);

  if (skillsErrorStatus === 500) {
    return <ErrorPage type="500" />;
  }

  return (
    <div className={styles.filtersPage}>
      <div className={styles.filtersPanelPontainer}>
        <FiltersPanel skillsCategories={skillsCategories} cities={cities} />
        {isAuthenticated && <RequestPanel />}
      </div>

      <div className={styles.filtersGrid}>
        <SelectedFilters />
        <Catalog isAuthenticated={isAuthenticated} isFiltered={false} />
      </div>
    </div>
  );
};
