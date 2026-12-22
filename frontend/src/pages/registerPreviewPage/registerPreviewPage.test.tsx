import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { registerUserApi } from '@/api/skillSwapApi';
import {
  updateStepOneData,
  updateStepThreeData,
  updateStepTwoData,
} from '@/services/slices/registrationSlice';
import { stepActions } from '@/services/slices/stepSlice';
import { rootReducer } from '@/services/store/store';
import RegisterPreviewPage from './registerPreviewPage';

vi.mock('@/api/skillSwapApi', async importOriginal => {
  const actual = await importOriginal<typeof import('@/api/skillSwapApi')>();
  return {
    ...actual,
    registerUserApi: vi.fn(),
    createSkillApi: vi.fn(),
  };
});

vi.mock('@/features/auth/proposalPreviewModal/proposalPreviewModal', () => ({
  ProposalPreviewModal: ({ isOpen, onSuccess }: { isOpen: boolean; onSuccess: () => void }) =>
    isOpen ? (
      <button type="button" onClick={onSuccess}>
        Готово
      </button>
    ) : null,
}));

const registerUserApiMock = vi.mocked(registerUserApi);

const createStore = () => {
  const store = configureStore({ reducer: rootReducer });
  store.dispatch(stepActions.initializeSteps(3));
  store.dispatch(stepActions.goToStep(2));
  store.dispatch(updateStepOneData({ email: 'anna@example.com', password: 'password123' }));
  store.dispatch(
    updateStepTwoData({
      avatar: 'data:image/png;base64,avatar',
      name: 'Анна',
      birthdate: '15.05.1990',
      gender: 'Женский',
      city: 'Казань',
      cityId: 42,
      categories: ['Бизнес и карьера'],
      subcategories: ['Продажи и переговоры'],
    }),
  );
  store.dispatch(
    updateStepThreeData({
      skillName: 'Продажи',
      skillCategory: 'Бизнес и карьера',
      skillSubCategory: 'Продажи и переговоры',
      description: 'Научу продавать',
      images: ['data:image/png;base64,skill'],
      customSkillId: 'custom-skill-id',
      subcategoryId: 'subcategory-id',
      categoryId: 7,
      userId: 'user-id',
    }),
  );
  return store;
};

const renderPreviewPage = () => {
  const store = createStore();

  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/register/preview']}>
        <Routes>
          <Route path="/register" element={<div>Форма регистрации</div>} />
          <Route path="/register/preview" element={<RegisterPreviewPage />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );

  return store;
};

describe('RegisterPreviewPage', () => {
  beforeEach(() => {
    registerUserApiMock.mockReset();
  });

  test('при 409 возвращает к первому шагу и сохраняет остальные данные', async () => {
    registerUserApiMock.mockRejectedValue({
      statusCode: 409,
      message: 'Пользователь с таким email уже существует',
    });
    const store = renderPreviewPage();

    fireEvent.click(screen.getByRole('button', { name: 'Готово' }));

    expect(await screen.findByText('Форма регистрации')).toBeInTheDocument();
    expect(store.getState().step.currentStep).toBe(0);
    expect(store.getState().register.emailConflictError).toBe(
      'Пользователь с таким email уже существует',
    );
    expect(store.getState().register.stepOneData.email).toBe('anna@example.com');
    expect(store.getState().register.stepTwoData.name).toBe('Анна');
    expect(store.getState().register.stepThreeData.skillName).toBe('Продажи');
  });

  test('не возвращает к первому шагу при другой ошибке регистрации', async () => {
    registerUserApiMock.mockRejectedValue({
      statusCode: 500,
      message: 'Внутренняя ошибка сервера',
    });
    const store = renderPreviewPage();

    fireEvent.click(screen.getByRole('button', { name: 'Готово' }));

    await waitFor(() => {
      expect(registerUserApiMock).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByText('Форма регистрации')).not.toBeInTheDocument();
    expect(store.getState().step.currentStep).toBe(2);
    expect(store.getState().register.emailConflictError).toBeUndefined();
  });
});
