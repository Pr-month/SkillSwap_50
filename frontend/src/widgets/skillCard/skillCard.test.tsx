import { render, screen } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { afterEach, describe, expect, it, vi } from 'vitest';
import authSlice from '@/services/slices/authSlice';
import { exchangeReducer } from '@/services/slices/exchangeSlice';
import SkillCard, { TeachableSkill } from './skillCard';

const skill: TeachableSkill = {
  customSkillId: 'skill-1',
  name: 'Готовка',
  category: 'Бизнес и карьера',
  description: 'Научу готовить',
  image: ['/uploads/skill.png', '/uploads/skill-2.png'],
};

const renderSkillCard = () => {
  const store = configureStore({
    reducer: {
      authUser: authSlice.reducer,
      exchange: exchangeReducer,
    },
  });

  return render(
    <Provider store={store}>
      <SkillCard skill={skill} ownerId="owner-1" hideActions />
    </Provider>,
  );
};

describe('SkillCard', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('показывает картинки навыка, загруженные на бэкенд', () => {
    renderSkillCard();

    expect(screen.getByAltText('Готовка (1/2)')).toHaveAttribute('src', '/uploads/skill.png');
    expect(screen.getByAltText('Превью 1: Готовка')).toHaveAttribute('src', '/uploads/skill-2.png');
  });

  it('запрашивает картинки с origin бэкенда при абсолютном URL API', () => {
    vi.stubEnv('VITE_SKILLSWAP_API_URL', 'http://localhost:3000/api');
    renderSkillCard();

    expect(screen.getByAltText('Готовка (1/2)')).toHaveAttribute(
      'src',
      'http://localhost:3000/uploads/skill.png',
    );
    expect(screen.getByAltText('Превью 1: Готовка')).toHaveAttribute(
      'src',
      'http://localhost:3000/uploads/skill-2.png',
    );
  });
});
