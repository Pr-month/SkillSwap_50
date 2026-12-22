import { Skill } from '@/shared/ui/skill/skill.tsx';
import styles from './userCard.module.css';
import { Button } from '@/shared/ui/button/button';
import { calculateAge, formatAge } from '@/shared/lib/helpers/data';
import { User } from '@/entities/user/model/types';
import { useDispatch, useSelector } from '@/services/store/store';
import { selectIsLiked } from '@/services/selectors/likeSelectors';
import { toggleLike } from '@/services/slices/likeSlice';
import { useNavigate } from 'react-router-dom';
import { useExchange } from '@/shared/hooks/useExchange';
import { resolveBackendFileUrl } from '@/shared/utils/backendFile';

type UserCardProps = User & {
  showLike?: boolean;
  showDescription?: boolean;
  showDetails?: boolean;
};

export const UserCard: React.FC<UserCardProps> = ({
  image,
  name,
  city,
  canTeach,
  wantsToLearn,
  _id,
  age,
  birthdayDate,
  age,
  description,
  showLike = true,
  showDescription = false,
  showDetails = true,
}) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { hasSentRequest } = useExchange();
  const alreadyRequested = hasSentRequest(authorId ?? _id);
  const learnSkill = wantsToLearn.slice(0, 2);
  const moreSkills = wantsToLearn.length - learnSkill.length;
  const cityName = city?.trim() ? city : '';
  const ageText =
    typeof age === 'number' ? String(age) : birthdayDate ? calculateAge(birthdayDate) : '';
  const cityAndAge = [cityName, ageText].filter(Boolean).join(', ');
  const isLiked = useSelector(state => selectIsLiked(state, _id));
  const cityName = city?.trim() ?? '';
  const ageText =
    typeof age === 'number' ? formatAge(age) : birthdayDate ? calculateAge(birthdayDate) : '';
  const cityAndAge = [cityName, ageText].filter(Boolean).join(', ');

  const handleLikeClick = () => {
    dispatch(toggleLike(_id));
  };

  const openProfile = () => {
    navigate(`/skill/${_id}`);
  };

  const imageUrl = typeof image === 'string' ? resolveBackendFileUrl(image) : undefined;

  return (
    <div className={styles.cardContainer}>
      <div className={styles.headerCard}>
        <img src={imageUrl} alt={`Avatar ${name}`} className={styles.image} />
        {showLike && (
          <div className={styles.cardLike}>
            <button
              onClick={handleLikeClick}
              className={`${styles.likeButton} ${isLiked ? styles.likeButtonActive : ''}`}
            />
          </div>
        )}
        <div className={styles.userInfo}>
          <p className={styles.userName}>{name}</p>
          {cityAndAge && <p className={styles.userCityAndAge}>{cityAndAge}</p>}
        </div>
      </div>
      <div className={styles.bodyCard}>
        {showDescription && description && <p className={styles.description}>{description}</p>}
        {canTeach?.name && (
          <div className={styles.teach}>
            <p className={styles.pointCard}>Может научить:</p>
            <div className={styles.skills}>
              <Skill type={canTeach.category}>{canTeach.name}</Skill>
            </div>
          </div>
        )}
        {learnSkill.length > 0 && (
          <div className={styles.teach}>
            <p className={styles.pointCard}>Хочет научиться:</p>
            <div className={styles.skills}>
              {learnSkill.map(skill => (
                <Skill type={skill.category} key={skill.customSkillId}>
                  {skill.name}
                </Skill>
              ))}
              {moreSkills > 0 && <Skill type={'Остальные категории'}>{`+ ${moreSkills}`}</Skill>}
            </div>
          </div>
        )}
      </div>
      {showDetails &&
        (alreadyRequested ? (
          <Button onClick={openProfile} type="secondary">
            <span className={styles.contentClock}>
              <div className={styles.clock} />
              <span>Обмен предложен</span>
            </span>
          </Button>
        ) : (
          <Button onClick={openProfile} type="primary">
            Подробнее
          </Button>
        ))}
    </div>
  );
};
