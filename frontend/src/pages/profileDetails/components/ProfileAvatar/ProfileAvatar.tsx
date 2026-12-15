import { useRef, ChangeEvent, useState } from 'react';
import { useSelector, useDispatch } from '@/services/store/store';
import { userSliceSelectors, userSliceActions } from '@/services/slices/authSlice';
import { updateAvatarApi, uploadFileApi } from '@/api/skillSwapApi';
import { useAuth } from '@/features/auth/context/AuthContext';
import styles from './ProfileAvatar.module.css';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

export function ProfileAvatar() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dispatch = useDispatch();
  const user = useSelector(userSliceSelectors.selectUser);
  const { user: authUser, login } = useAuth();
  const registrationData = JSON.parse(localStorage.getItem('registrationData') || '{}');
  const currentImage = typeof user?.image === 'string' ? user.image : '';
  const [avatarPreview, setAvatarPreview] = useState(
    authUser?.avatar || registrationData?.avatar || currentImage,
  );
  const [error, setError] = useState('');
  const [isUploading, setIsUploading] = useState(false);

  const handleAvatarChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Можно загрузить только jpeg, png, gif или webp');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setError('Максимальный размер файла 2MB');
      return;
    }

    try {
      setIsUploading(true);
      setError('');
      const { url } = await uploadFileApi(file);
      await updateAvatarApi(url);

      setAvatarPreview(url);

      const stored = JSON.parse(localStorage.getItem('registrationData') || '{}');
      localStorage.setItem('registrationData', JSON.stringify({ ...stored, avatar: url }));

      if (authUser) {
        login({ ...authUser, avatar: url });
      }

      if (user) {
        dispatch(
          userSliceActions.setUserData({
            ...user,
            image: url,
          }),
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось обновить аватар');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className={styles.profileAvatarBlock}>
      <img
        src={avatarPreview || '/default-avatar.png'}
        alt="Аватар"
        className={styles.profileAvatar}
        onError={e => {
          const target = e.target as HTMLImageElement;
          target.src = '/default-avatar.png';
        }}
      />
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleAvatarChange}
        accept="image/jpeg,image/png,image/gif,image/webp"
        style={{ display: 'none' }}
      />
      <button
        className={styles.profileEditPhotoBtn}
        onClick={() => fileInputRef.current?.click()}
        type="button"
        disabled={isUploading}
        aria-label="Изменить аватар"
      >
        <span className={styles.profileGalleryEdit} />
      </button>
      {error && <div className={styles.errorText}>{error}</div>}
    </div>
  );
}
