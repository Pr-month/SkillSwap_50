import { useEffect, useState, forwardRef } from 'react';
import { skillsMapping } from '@/shared/lib/categories';
import styles from './skillsDropdown.module.css';
import { useSelector, useDispatch } from '@/services/store/store';
import { getCategories } from '@/services/slices/categoriesSlice';
import { Category } from '@/entities/category/model/types';
import Loader from '@/shared/ui/Loader/loader';

const DEFAULT_CATEGORY_COLOR = '#E7F2F6';
const DEFAULT_CATEGORY_ICON = '/src/app/assets/static/images/iconsCategory/book.svg';

function getCategoryStyle(categoryName: string) {
  const mapping = skillsMapping[categoryName as keyof typeof skillsMapping];

  return {
    color: DEFAULT_CATEGORY_COLOR,
    icon: mapping?.icon ?? DEFAULT_CATEGORY_ICON,
  };
}

interface SkillsDropdownProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SkillsDropdown = forwardRef<HTMLDivElement, SkillsDropdownProps>(({ isOpen }, ref) => {
  const [isMobile, setIsMobile] = useState(false);

  const dispatch = useDispatch();
  const category = useSelector(state => state.categories.categories);
  const loading = useSelector(state => state.categories.loading);
  const error = useSelector(state => state.categories.error);

  useEffect(() => {
    if (category.length === 0 && !loading && !error) {
      dispatch(getCategories());
    }
  }, [dispatch, category.length, loading, error]);

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  if (!isOpen) return null;
  if (loading) {
    return (
      <div ref={ref} className={styles.skillsDropdown}>
        <Loader />
      </div>
    );
  };
  if (error) {
    return (
      <div ref={ref} className={styles.skillsDropdown}>
        <p>{error}</p>
      </div>
    );
  };

  const renderCategory = (category: Category, iconPath: string, bgColor: string) => (
    <div className={styles.skillscategory} key={category.id}>
      <div className={styles.skillscategoryHeader}>
        <div className={styles.icon} style={{ backgroundColor: bgColor }}>
          <div
            className={styles.iconMask}
            style={{
              maskImage: `url(${iconPath})`,
              WebkitMaskImage: `url(${iconPath})`,
            }}
          />
        </div>
        <div className={styles.categoryContent}>
          <h3 className={styles.categoryTitle}>{category.name}</h3>
          <div className={styles.subcategories}>
            {category.children.map(sub => (
              <div key={sub.id} className={styles.subcategory}>
                {sub.name}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  const firstColumnCategories = category.filter((_, i) => i % 2 === 0);
  const secondColumnCategories = category.filter((_, i) => i % 2 !== 0);

  return (
    <div ref={ref} className={styles.skillsDropdown}>
      <div className={styles.skillsdropdownContent}>
        {!isMobile && (
          <>
            <div className={styles.skillscolumn}>
              {firstColumnCategories.map(category => {
                const { color, icon } = getCategoryStyle(category.name);
                return renderCategory(category, icon, color);
              })}
            </div>
            <div className={styles.skillscolumn}>
              {secondColumnCategories.map(category => {
                const { color, icon } = getCategoryStyle(category.name);
                return renderCategory(category, icon, color);
              })}
            </div>
          </>
        )}
        {isMobile && (
          <div className={styles.skillscolumn}>
            {category.map(category => {
              const { color, icon } = getCategoryStyle(category.name);
              return renderCategory(category, icon, color);
            })}
          </div>
        )}
      </div>
    </div>
  );
});

SkillsDropdown.displayName = 'SkillsDropdown';
