import { useEffect, useState } from 'react';
import { useSelector } from '@/services/store/store';
import { userSliceSelectors } from '@/services/slices/authSlice';
import { getErrorMessage } from '@/shared/utils/errorMessage';
import { resolveBackendFileUrl } from '@/shared/utils/backendFile';
import { getSkillsByAuthorApi, type TSkillDetails } from '@/api/skillSwapApi';
import styles from './ProfileSkills.module.css';

export function ProfileSkills() {
  const user = useSelector(userSliceSelectors.selectUser);
  const userId = user?._id;
  const [skills, setSkills] = useState<TSkillDetails[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    if (!userId) {
      setSkills([]);
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    setLoadError('');

    getSkillsByAuthorApi(userId)
      .then(loadedSkills => {
        if (!cancelled) setSkills(loadedSkills);
      })
      .catch(error => {
        if (cancelled) return;
        setSkills([]);
        setLoadError(getErrorMessage(error, 'Не удалось загрузить навыки'));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (isLoading) {
    return (
      <div className={styles.container}>
        <p className={styles.statusText} role="status">
          Загрузка навыков...
        </p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className={styles.container}>
        <p className={styles.errorText} role="alert">
          {loadError}
        </p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {skills.length === 0 ? (
        <p className={styles.emptyText}>Навыки не указаны</p>
      ) : (
        skills.map(skill => (
          <div key={skill.id} className={styles.skillCard} style={{ backgroundColor: '#E9F7E7' }}>
            <p className={styles.skillName}>{skill.name}</p>
            {skill.description && (
              <p className={styles.skillDescription}>{skill.description}</p>
            )}
            {skill.skillImages && skill.skillImages.length > 0 && (
              <div className={styles.imageList}>
                {skill.skillImages.map((image, index) => (
                  <img
                    key={`${image}-${index}`}
                    src={resolveBackendFileUrl(image)}
                    alt={`${skill.name}: изображение ${index + 1}`}
                    className={styles.imagePreview}
                  />
                ))}
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
}
