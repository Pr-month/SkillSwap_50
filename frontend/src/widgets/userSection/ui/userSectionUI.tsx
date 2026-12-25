import { Link } from 'react-router-dom';
import { resolveBackendFileUrl } from '@/shared/utils/backendFile';
import React from 'react';
import styles from './userSection.module.css';
import { UserCard } from '@/widgets/userCard/userCard';
import { InfiniteScroll } from '../../../features/scroll/infiniteScroll/infiniteScroll';
import { User } from '@/entities/user/model/types';
import { Button } from '@/shared/ui/button/button';
import type { CatalogSkill } from '@/api/skillSwapApi';
import cardStyles from '@/widgets/userCard/userCard.module.css';

interface UserSectionUIProps {
  displayTitle: string;
  buttonText: string;
  buttonAction?: () => void;
  users: User[];
  skills?: CatalogSkill[];
  onLoadMore?: () => void;
  loading?: boolean;
  isRecommended?: boolean;
  hasMore?: boolean;
}

export const UserSectionUI: React.FC<UserSectionUIProps> = ({
  displayTitle,
  buttonText,
  buttonAction,
  users,
  skills,
  onLoadMore,
  loading,
  isRecommended = false,
  hasMore = false, // По умолчанию false — безопасно
}) => {
  if (skills === undefined && users.length === 0) return null;

  return (
    <div className={styles.category}>
      <div className={styles.categoryHeader}>
        <h1>{displayTitle}</h1>
        {buttonAction && (
          <div className={styles.customButton}>
            <Button type="tertiary" onClick={buttonAction}>
              {buttonText}
            </Button>
          </div>
        )}
      </div>

      {skills !== undefined ? (
        <>
          <div className={styles.usersGrid}>
            {skills.map(skill => (
              <Link to={'/skill/' + skill.id} key={skill.id} className={cardStyles.cardContainer}>
                <div className={cardStyles.headerCard}>
                  {skill.skillImages?.[0] && (
                    <img
                      src={resolveBackendFileUrl(skill.skillImages[0])}
                      alt={skill.name}
                      className={cardStyles.image}
                    />
                  )}
                  <p className={cardStyles.userName}>{skill.name}</p>
                </div>
                <div className={cardStyles.bodyCard}>{skill.description}</div>
              </Link>
            ))}
          </div>
          {hasMore && (
            <div className={styles.customButton}>
              <Button type="secondary" onClick={onLoadMore} disabled={loading}>
                Показать ещё
              </Button>
            </div>
          )}
        </>
      ) : isRecommended ? (
        <InfiniteScroll
          items={users}
          renderItem={user => <UserCard {...user} />}
          hasMore={hasMore} // ✅ Динамическое значение
          onLoadMore={onLoadMore ?? (() => {})} // ✅ Безопасный fallback
          loading={loading}
          minItems={20}
        />
      ) : (
        <div className={styles.usersGrid}>
          {users.map(user => (
            <UserCard key={user._id} {...user} />
          ))}
        </div>
      )}
    </div>
  );
};
