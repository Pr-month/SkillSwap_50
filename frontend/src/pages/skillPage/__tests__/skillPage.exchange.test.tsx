import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SkillPage from '../skillPage';
import {
  createRequestApi,
  getCatalogSkillsApi,
  getSimilarUsersApi,
  getSkillByIdApi,
  getUserByIdApi,
} from '@/api/skillSwapApi';
import type { CatalogSkill } from '@/api/skillSwapApi';
import authSlice, { userSliceActions } from '@/services/slices/authSlice';
import { exchangeReducer } from '@/services/slices/exchangeSlice';
import likeReducer from '@/services/slices/likeSlice';
import type { User } from '@/entities/user/model/types';

vi.mock('@/widgets/skillCard/skillCard', () => ({
  default: ({ onExchangeClick }: { onExchangeClick?: () => void }) => (
    <button type="button" onClick={onExchangeClick}>
      Открыть обмен
    </button>
  ),
}));

vi.mock('@/widgets/sameOffers/sameOffers', () => ({
  default: () => null,
}));

vi.mock('@/features/alreadyProposedModal/alreadyProposedModal', () => ({
  AlreadyProposedModal: () => <div data-testid="already-proposed">Вы предложили обмен</div>,
}));

vi.mock('@/features/modal/modal', () => ({
  Modal: ({
    title,
    description,
    children,
    primaryButtonText,
    primaryButtonAction,
    secondaryButtonText,
    secondaryButtonAction,
  }: {
    title?: string;
    description?: string;
    children?: React.ReactNode;
    primaryButtonText?: string;
    primaryButtonAction?: () => void;
    secondaryButtonText?: string;
    secondaryButtonAction?: () => void;
  }) => (
    <div role="dialog" aria-label={title}>
      {title && <h2>{title}</h2>}
      {description && <p>{description}</p>}
      {children}
      {primaryButtonText && (
        <button type="button" onClick={primaryButtonAction}>
          {primaryButtonText}
        </button>
      )}
      {secondaryButtonText && secondaryButtonAction && (
        <button type="button" onClick={secondaryButtonAction}>
          {secondaryButtonText}
        </button>
      )}
    </div>
  ),
}));

vi.mock('@/api/skillSwapApi', async importOriginal => {
  const actual = await importOriginal<typeof import('@/api/skillSwapApi')>();
  return {
    ...actual,
    createRequestApi: vi.fn(),
    getCatalogSkillsApi: vi.fn(),
    getSimilarUsersApi: vi.fn(),
    getSkillByIdApi: vi.fn(),
    getUserByIdApi: vi.fn(),
  };
});

const skill = {
  id: 42,
  name: 'Игра на барабанах',
  description: 'Научу играть с нуля',
  skillImages: [],
  authorId: 7,
  likedByUserIds: [],
};

const author = {
  id: 7,
  name: 'Иван',
  about: null,
  city: { id: 1, name: 'Санкт-Петербург' },
  gender: 'MALE' as const,
  avatar: null,
  age: 34,
};

const currentUser = {
  _id: '1',
  name: 'Анна',
  image: '',
  city: 'Москва',
  gender: 'female',
  birthdayDate: '',
  description: '',
  likes: [],
  createdAt: '',
  wantsToLearn: [],
  canTeach: {
    category: 'Остальные категории',
    subcategory: '',
    subcategoryId: '',
    name: 'Гитара',
    image: [],
    description: '',
    customSkillId: '21',
  },
} as unknown as User;

const ownSkill: CatalogSkill = {
  id: 21,
  name: 'Гитара',
  description: null,
  skillImages: null,
  authorId: 1,
  likedByUserIds: null,
};

const renderSkillPage = (user: User = currentUser) => {
  const store = configureStore({
    reducer: {
      authUser: authSlice.reducer,
      exchange: exchangeReducer,
      likes: likeReducer,
    },
  });
  store.dispatch(userSliceActions.setUserData(user));

  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/skill/42']}>
        <Routes>
          <Route path="/skill/:id" element={<SkillPage />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
};

const openChooseSkillModal = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'Открыть обмен' }));
  return screen.findByRole('dialog', { name: 'Выберите навык для обмена' });
};

const confirmWithSkill = (dialog: HTMLElement, skillName: string) => {
  fireEvent.click(within(dialog).getByLabelText(skillName));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Предложить обмен' }));
};

describe('SkillPage: отправка заявки на обмен', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    vi.mocked(getSimilarUsersApi).mockResolvedValue([]);
    vi.mocked(getSkillByIdApi).mockResolvedValue(skill);
    vi.mocked(getUserByIdApi).mockResolvedValue(author);
    vi.mocked(getCatalogSkillsApi).mockResolvedValue([]);
  });

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('отправляет POST /requests и показывает успех только после ответа бэкенда', async () => {
    let resolveRequest!: (value: { id: number }) => void;
    vi.mocked(createRequestApi).mockReturnValue(
      new Promise(resolve => {
        resolveRequest = resolve;
      }),
    );

    renderSkillPage();
    const dialog = await openChooseSkillModal();
    confirmWithSkill(dialog, 'Гитара');

    await waitFor(() =>
      expect(createRequestApi).toHaveBeenCalledWith({ offeredSkillId: 21, requestedSkillId: 42 }),
    );
    expect(createRequestApi).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('already-proposed')).not.toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Отправляем...' })).toBeDisabled();

    await act(async () => {
      resolveRequest({ id: 15 });
    });

    expect(await screen.findByTestId('already-proposed')).toBeInTheDocument();
  });

  it('не показывает окно успеха и выводит ошибку, если POST /requests не прошёл', async () => {
    vi.mocked(createRequestApi).mockRejectedValue(new Error('Навык уже предложен'));

    renderSkillPage();
    const dialog = await openChooseSkillModal();
    confirmWithSkill(dialog, 'Гитара');

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Навык уже предложен');
    expect(screen.queryByTestId('already-proposed')).not.toBeInTheDocument();
    await waitFor(() =>
      expect(within(dialog).getByRole('button', { name: 'Предложить обмен' })).toBeEnabled(),
    );
  });

  it('загружает навыки пользователя, если их нет в состоянии авторизации', async () => {
    let resolveSkills!: (value: CatalogSkill[]) => void;
    vi.mocked(getCatalogSkillsApi).mockReturnValue(
      new Promise(resolve => {
        resolveSkills = resolve;
      }),
    );
    vi.mocked(createRequestApi).mockResolvedValue({ id: 15 });
    const userWithoutSkills = { ...currentUser, canTeach: undefined } as unknown as User;

    renderSkillPage(userWithoutSkills);
    fireEvent.click(await screen.findByRole('button', { name: 'Открыть обмен' }));
    expect(await screen.findByText('Загружаем ваши навыки...')).toBeInTheDocument();

    await act(async () => {
      resolveSkills([ownSkill]);
    });

    const dialog = await screen.findByRole('dialog', { name: 'Выберите навык для обмена' });
    expect(getCatalogSkillsApi).toHaveBeenCalled();
    confirmWithSkill(dialog, 'Гитара');

    await waitFor(() =>
      expect(createRequestApi).toHaveBeenCalledWith({ offeredSkillId: 21, requestedSkillId: 42 }),
    );
    expect(await screen.findByTestId('already-proposed')).toBeInTheDocument();
  });
});
