import { useEffect, useState } from 'react';
import { getCurrentUserApi, type CurrentUser } from '@/api/skillSwapApi';
import { useLocation, Routes, Route } from 'react-router-dom';
import styles from './ProfileDetailsPage.module.css';
import { ProfileSidebar } from './components/ProfileSidebar/ProfileSidebar';
import { ProfileAvatar } from './components/ProfileAvatar/ProfileAvatar';
import { ProfileForm } from './components/ProfileForm/ProfileForm';
import { ProfileRequests } from './components/ProfileRequests/ProfileRequests';
import { ProfileExchanges } from './components/ProfileExchanges/ProfileExchanges';
import { ProfileFavorites } from './components/ProfileFavorites/ProfileFavorites';
import { ProfileSkills } from './components/ProfileSkills/ProfileSkills';

function PersonalDetails() {
  const [profile, setProfile] = useState<CurrentUser | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    getCurrentUserApi(controller.signal)
      .then(data => {
        if (!controller.signal.aborted) setProfile(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('Не удалось загрузить личные данные');
      });
    return () => controller.abort();
  }, []);

  if (error) return <p role="alert">{error}</p>;
  if (!profile) return <p role="status">Загрузка личных данных...</p>;

  return (
    <>
      <ProfileAvatar avatar={profile.avatar} />
      <ProfileForm profile={profile} />
    </>
  );
}

export default function ProfileDetailsPage() {
  const location = useLocation();

  return (
    <div className={styles.profileWrapper}>
      <div className={styles.profileContent}>
        <ProfileSidebar currentPath={location.pathname} />
        <main className={styles.profileMain}>
          <Routes>
            <Route
              path="/details"
              element={<PersonalDetails />}
            />
            <Route path="/requests" element={<ProfileRequests />} />
            <Route path="/exchanges" element={<ProfileExchanges />} />
            <Route path="/favorites" element={<ProfileFavorites />} />
            <Route path="/skills" element={<ProfileSkills />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
