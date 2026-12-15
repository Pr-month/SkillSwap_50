import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { loginUserApi } from '@/api/skillSwapApi';
import { rootReducer } from '@/services/store/store';
import { AuthFormContainer } from './authFormContainer';

vi.mock('@/api/skillSwapApi', async importOriginal => {
  const actual = await importOriginal<typeof import('@/api/skillSwapApi')>();
  return {
    ...actual,
    loginUserApi: vi.fn(),
  };
});

const loginUserApiMock = vi.mocked(loginUserApi);

const renderLoginForm = () => {
  const store = configureStore({ reducer: rootReducer });

  render(
    <Provider store={store}>
      <AuthFormContainer isFirstStage={false} />
    </Provider>,
  );

  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: 'anna@example.com' },
  });
  fireEvent.change(screen.getByLabelText('Пароль'), {
    target: { value: 'password123' },
  });

  const form = screen.getByRole('button', { name: 'Войти' }).closest('form');
  if (!form) {
    throw new Error('Форма входа не найдена');
  }
  fireEvent.submit(form);
};

describe('AuthFormContainer', () => {
  beforeEach(() => {
    loginUserApiMock.mockReset();
  });

  test('показывает строковое сообщение об ошибке бэкенда в форме входа', async () => {
    loginUserApiMock.mockRejectedValue({
      statusCode: 401,
      message: 'Неверный email или пароль',
    });

    renderLoginForm();

    expect(await screen.findByText('Неверный email или пароль')).toBeInTheDocument();
  });

  test('показывает все сообщения валидации, если message пришёл массивом', async () => {
    loginUserApiMock.mockRejectedValue({
      statusCode: 400,
      message: ['Некорректный email', 'Пароль слишком короткий'],
    });

    renderLoginForm();

    expect(
      await screen.findByText('Некорректный email, Пароль слишком короткий'),
    ).toBeInTheDocument();
  });

  test('очищает ошибку бэкенда, когда пользователь меняет данные', async () => {
    loginUserApiMock.mockRejectedValue({
      statusCode: 401,
      message: 'Неверный email или пароль',
    });

    renderLoginForm();

    expect(await screen.findByText('Неверный email или пароль')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'other@example.com' },
    });

    await waitFor(() => {
      expect(screen.queryByText('Неверный email или пароль')).not.toBeInTheDocument();
    });
  });
});
