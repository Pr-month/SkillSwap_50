import { AuthProvider } from '@/features/auth/context/AuthProvider';
import { Header } from '@/widgets/Header/Header';
import { Footer } from '@/widgets/Footer/Footer';
import { Outlet } from 'react-router-dom';
import { userSliceActions } from '@/services/slices/authSlice';
import { useDispatch } from '@/services/store/store';
import styles from './MainLayout.module.css';

export const MainLayout = () => {
  const dispatch = useDispatch();
  return (
    <AuthProvider onLogout={() => dispatch(userSliceActions.clearUserData())}>
      <Header />
      <main className={styles.content}>
        <Outlet />
      </main>
      <Footer />
    </AuthProvider>
  );
};
