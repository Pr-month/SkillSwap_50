import styles from './likeButton.module.css';
import { useLike } from '@/shared/hooks/useLike';

interface LikeButtonProps {
  itemId: string;
  className?: string;
  ariaLabel?: string;
  /** Позволяет управлять состоянием сердечка снаружи, например со страницы навыка. */
  isLiked?: boolean;
  /** Переопределяет действие по клику, если лайк обрабатывается вызывающим кодом. */
  onClick?: () => void;
}

export const LikeButton: React.FC<LikeButtonProps> = ({
  itemId,
  className = '',
  ariaLabel = 'Поставить лайк',
  isLiked: isLikedProp,
  onClick,
}) => {
  const { isLiked: isLikedFromStore, toggleLike } = useLike({ itemId });
  const isLiked = isLikedProp ?? isLikedFromStore;

  return (
    <button
      type="button"
      onClick={onClick ?? toggleLike}
      className={`${className} ${isLiked ? styles.likeButtonActive : styles.likeButton}`}
      aria-label={isLiked ? 'Убрать лайк' : ariaLabel}
      data-testid="like-button"
    />
  );
};
