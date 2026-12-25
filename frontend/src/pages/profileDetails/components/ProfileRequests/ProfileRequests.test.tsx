import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProfileRequests } from './ProfileRequests';
import {
  acceptRequestApi,
  deleteRequestApi,
  getIncomingRequestsApi,
  getOutgoingRequestsApi,
  rejectRequestApi,
} from '@/api/skillSwapApi';
import type { IncomingRequest, OutgoingRequest } from '@/api/skillSwapApi';
import { exchangeReducer } from '@/services/slices/exchangeSlice';

vi.mock('@/api/skillSwapApi', async importOriginal => {
  const actual = await importOriginal<typeof import('@/api/skillSwapApi')>();
  return {
    ...actual,
    acceptRequestApi: vi.fn(),
    deleteRequestApi: vi.fn(),
    getIncomingRequestsApi: vi.fn(),
    getOutgoingRequestsApi: vi.fn(),
    rejectRequestApi: vi.fn(),
  };
});

const incomingRequest: IncomingRequest = {
  id: 15,
  status: 'pending',
  sender: { id: 7, name: 'Иван' },
  offeredSkill: { title: 'Гитара' },
  requestedSkill: { title: 'Программирование' },
};

const outgoingRequest: OutgoingRequest = {
  id: 16,
  status: 'pending',
  receiver: { id: 8, name: 'Мария' },
  offeredSkill: { title: 'Гитара' },
  requestedSkill: { title: 'Программирование' },
};

const renderProfileRequests = () => {
  const store = configureStore({
    reducer: {
      exchange: exchangeReducer,
    },
  });

  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/profile/requests']}>
        <ProfileRequests />
      </MemoryRouter>
    </Provider>,
  );
};

describe('ProfileRequests: заявки на обмен', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(getIncomingRequestsApi).mockResolvedValue([]);
    vi.mocked(getOutgoingRequestsApi).mockResolvedValue([]);
    vi.mocked(acceptRequestApi).mockResolvedValue(undefined);
    vi.mocked(deleteRequestApi).mockResolvedValue({ id: outgoingRequest.id });
    vi.mocked(rejectRequestApi).mockResolvedValue(undefined);
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('выводит отправителя, предлагаемый навык и навык, которому хочет научиться', async () => {
    vi.mocked(getIncomingRequestsApi).mockResolvedValue([incomingRequest]);

    renderProfileRequests();

    expect(await screen.findByRole('heading', { name: 'Иван' })).toBeInTheDocument();
    expect(screen.getByText('Предлагает')).toBeInTheDocument();
    expect(screen.getByText('Гитара')).toBeInTheDocument();
    expect(screen.getByText('Хочет научиться')).toBeInTheDocument();
    expect(screen.getByText('Программирование')).toBeInTheDocument();
    expect(getIncomingRequestsApi).toHaveBeenCalledTimes(1);
  });

  it('показывает пустое состояние и не выводит тестовые заявки', async () => {
    renderProfileRequests();

    expect(
      await screen.findByText('К сожалению, на данный момент, заявок на обмен нет'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(screen.queryByText('Алексей')).not.toBeInTheDocument();
    expect(screen.queryByText('Мария')).not.toBeInTheDocument();
    expect(screen.queryByText('Иван')).not.toBeInTheDocument();
  });

  it('выводит получателя, предлагаемый навык и навык, которому хочет научиться', async () => {
    vi.mocked(getOutgoingRequestsApi).mockResolvedValue([outgoingRequest]);

    renderProfileRequests();

    expect(await screen.findByRole('heading', { name: 'Мария' })).toBeInTheDocument();
    expect(screen.getByText('Вы предлагаете')).toBeInTheDocument();
    expect(screen.getByText('Гитара')).toBeInTheDocument();
    expect(screen.getByText('Хотите научиться')).toBeInTheDocument();
    expect(screen.getByText('Программирование')).toBeInTheDocument();
    expect(
      screen.queryByText('К сожалению, на данный момент, заявок на обмен нет'),
    ).not.toBeInTheDocument();
    expect(getIncomingRequestsApi).toHaveBeenCalledTimes(1);
    expect(getOutgoingRequestsApi).toHaveBeenCalledTimes(1);
  });

  it('показывает входящие заявки, если исходящие загрузить не удалось', async () => {
    vi.mocked(getIncomingRequestsApi).mockResolvedValue([incomingRequest]);
    vi.mocked(getOutgoingRequestsApi).mockRejectedValue({
      statusCode: 500,
      message: 'Сервер недоступен',
    });

    renderProfileRequests();

    expect(await screen.findByRole('alert')).toHaveTextContent('Сервер недоступен');
    expect(screen.getByRole('heading', { name: 'Иван' })).toBeInTheDocument();
    expect(screen.getByText('Гитара')).toBeInTheDocument();
    expect(screen.getByText('Программирование')).toBeInTheDocument();
  });

  it('показывает ошибку загрузки входящих заявок', async () => {
    vi.mocked(getIncomingRequestsApi).mockRejectedValue({
      statusCode: 500,
      message: 'Сервер недоступен',
    });

    renderProfileRequests();

    expect(await screen.findByRole('alert')).toHaveTextContent('Сервер недоступен');
  });

  it('принимает заявку и обновляет список входящих', async () => {
    vi.mocked(getIncomingRequestsApi)
      .mockResolvedValueOnce([incomingRequest])
      .mockResolvedValueOnce([]);

    renderProfileRequests();
    fireEvent.click(await screen.findByRole('button', { name: 'Принять' }));

    await waitFor(() => {
      expect(acceptRequestApi).toHaveBeenCalledWith(incomingRequest.id);
    });
    expect(
      await screen.findByText('К сожалению, на данный момент, заявок на обмен нет'),
    ).toBeInTheDocument();
  });

  it('оставляет заявку в списке, если отклонить её не удалось', async () => {
    vi.mocked(getIncomingRequestsApi).mockResolvedValue([incomingRequest]);
    vi.mocked(rejectRequestApi).mockRejectedValue({
      statusCode: 400,
      message: 'Не удалось отклонить заявку',
    });

    renderProfileRequests();
    fireEvent.click(await screen.findByRole('button', { name: 'Отклонить' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось отклонить заявку');
    expect(screen.getByText('Иван')).toBeInTheDocument();
    expect(screen.getByText('Гитара')).toBeInTheDocument();
  });

  it('отменяет исходящую заявку и убирает её из списка', async () => {
    vi.mocked(getOutgoingRequestsApi).mockResolvedValue([outgoingRequest]);

    renderProfileRequests();
    fireEvent.click(await screen.findByRole('button', { name: 'Отменить' }));

    await waitFor(() => {
      expect(deleteRequestApi).toHaveBeenCalledWith(outgoingRequest.id);
    });
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Мария' })).not.toBeInTheDocument();
    });
    expect(
      screen.getByText('К сожалению, на данный момент, заявок на обмен нет'),
    ).toBeInTheDocument();
    expect(getOutgoingRequestsApi).toHaveBeenCalledTimes(1);
  });

  it('оставляет исходящую заявку в списке, если отменить её не удалось', async () => {
    vi.mocked(getOutgoingRequestsApi).mockResolvedValue([outgoingRequest]);
    vi.mocked(deleteRequestApi).mockRejectedValue({
      statusCode: 400,
      message: 'Не удалось отменить заявку',
    });

    renderProfileRequests();
    fireEvent.click(await screen.findByRole('button', { name: 'Отменить' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось отменить заявку');
    expect(screen.getByRole('heading', { name: 'Мария' })).toBeInTheDocument();
    expect(screen.getByText('Гитара')).toBeInTheDocument();
  });
});
