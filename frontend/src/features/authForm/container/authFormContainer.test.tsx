import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { loginUserApi } from '@/api/skillSwapApi';
import { stepActions } from '@/services/slices/stepSlice';
import {
  registerUser,
  updateStepOneData,
  updateStepTwoData,
} from '@/services/slices/registrationSlice';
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

const createStore = () => {
  const store = configureStore({ reducer: rootReducer });
  store.dispatch(stepActions.initializeSteps(3));
  return store;
};

const getFormByButtonName = (buttonName: string) => {
  const form = screen.getByRole('button', { name: buttonName }).closest('form');
  if (!form) {
    throw new Error('Форма не найдена');
  }
  return form;
};

const renderRegistrationForm = () => {
  const store = createStore();

  render(
    <Provider store={store}>
      <AuthFormContainer isFirstStage={true} />
    </Provider>,
  );

  return { store, form: getFormByButtonName('Далее') };
};

const fillCredentials = (email: string, password: string) => {
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: email },
  });
  fireEvent.change(screen.getByLabelText('Пароль'), {
    target: { value: password },
  });
};

const renderLoginForm = () => {
  const store = createStore();

  render(
    <Provider store={store}>
      <AuthFormContainer isFirstStage={false} />
    </Provider>,
  );

  fillCredentials('anna@example.com', 'password123');

  const form = getFormByButtonName('Войти');
  fireEvent.submit(form);
};

describe('AuthFormContainer', () => {
  beforeEach(() => {
    loginUserApiMock.mockReset();
    localStorage.clear();
  });

  test('не переходит на второй шаг, если email некорректный', async () => {
    const { store, form } = renderRegistrationForm();

    fillCredentials('invalid-email', 'password123');
    fireEvent.submit(form);

    expect(await screen.findByText('Некорректный формат email')).toBeInTheDocument();
    expect(store.getState().step.currentStep).toBe(0);
    expect(store.getState().register.stepOneData).toEqual({
      email: undefined,
      password: undefined,
    });
    expect(localStorage.getItem('registrationData')).toBeNull();
  });

  test('не переходит на второй шаг, если email и пароль не заполнены', async () => {
    const { store, form } = renderRegistrationForm();

    fireEvent.submit(form);

    expect(await screen.findByText('Поле Email обязательно для заполнения')).toBeInTheDocument();
    expect(screen.getByText('Поле Пароль обязательно для заполнения')).toBeInTheDocument();
    expect(store.getState().step.currentStep).toBe(0);
    expect(store.getState().register.stepOneData).toEqual({
      email: undefined,
      password: undefined,
    });
  });

  test('не переходит на второй шаг, если пароль короче 8 символов', async () => {
    const { store, form } = renderRegistrationForm();

    fillCredentials('anna@example.com', '1234567');
    fireEvent.submit(form);

    expect(
      await screen.findByText('Пароль должен содержать минимум 8 символов'),
    ).toBeInTheDocument();
    expect(store.getState().step.currentStep).toBe(0);
    expect(store.getState().register.stepOneData).toEqual({
      email: undefined,
      password: undefined,
    });
    expect(localStorage.getItem('registrationData')).toBeNull();
  });

  test('передаёт email и пароль дальше и не создаёт пользователя на первом шаге', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const { store, form } = renderRegistrationForm();

    fillCredentials('anna@example.com', '12345678');
    fireEvent.submit(form);

    expect(store.getState().step.currentStep).toBe(1);
    expect(store.getState().register.stepOneData).toEqual({
      email: 'anna@example.com',
      password: '12345678',
    });
    expect(localStorage.getItem('registrationData')).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();

    fetchSpy.mockRestore();
  });

  test('показывает строковое сообщение об ошибке бэкенда в форме входа', async () => {
    loginUserApiMock.mockRejectedValue({
      statusCode: 401,
      message: 'Неверный email или пароль',
    });

    renderLoginForm();

    expect(await screen.findByText('Неверный email или пароль')).toBeInTheDocument();
  });

  test('показывает ошибку занятого email и сохраняет остальные заполненные поля', () => {
    const store = createStore();
    store.dispatch(updateStepOneData({ email: 'taken@example.com', password: 'password123' }));
    store.dispatch(updateStepTwoData({ name: 'Анна', city: 'Казань', cityId: 42 }));
    store.dispatch({
      type: registerUser.rejected.type,
      payload: {
        statusCode: 409,
        message: 'Пользователь с таким email уже существует',
      },
      error: { message: 'Rejected' },
    });

    render(
      <Provider store={store}>
        <AuthFormContainer isFirstStage={true} />
      </Provider>,
    );

    expect(screen.getByLabelText('Email')).toHaveValue('taken@example.com');
    expect(screen.getByLabelText('Пароль')).toHaveValue('password123');
    expect(screen.getByText('Пользователь с таким email уже существует')).toBeInTheDocument();
    expect(store.getState().register.stepTwoData).toEqual({
      name: 'Анна',
      birthdate: undefined,
      gender: undefined,
      city: 'Казань',
      cityId: 42,
      categories: undefined,
      subcategories: undefined,
      avatar: undefined,
    });
  });

  test('очищает ошибку занятого email, когда пользователь меняет email', async () => {
    const store = createStore();
    store.dispatch(updateStepOneData({ email: 'taken@example.com', password: 'password123' }));
    store.dispatch({
      type: registerUser.rejected.type,
      payload: {
        statusCode: 409,
        message: 'Пользователь с таким email уже существует',
      },
      error: { message: 'Rejected' },
    });

    render(
      <Provider store={store}>
        <AuthFormContainer isFirstStage={true} />
      </Provider>,
    );

    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'free@example.com' },
    });

    await waitFor(() => {
      expect(
        screen.queryByText('Пользователь с таким email уже существует'),
      ).not.toBeInTheDocument();
    });
    expect(store.getState().register.emailConflictError).toBeUndefined();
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
