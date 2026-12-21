# SkillSwap

## Локальный запуск

Команды npm выполняйте в каталоге соответствующего приложения. Для тестов используйте Node.js 20, как в CI.

1. В `backend/` скопируйте `.env.example` в `.env` и настройте PostgreSQL и JWT. Для запуска только базы из корня выполните `docker compose --env-file backend/.env up -d db`. При локальном запуске API укажите в `backend/.env` хост localhost и порт опубликованной базы.
2. В `backend/` выполните `npm ci`, затем `npm run start:dev`. API доступен на http://localhost:3000.
3. В другом терминале из `frontend/` выполните `npm ci`, затем `npm run dev`. Откройте http://localhost:8080. Vite перенаправляет запросы с префиксами `/api` и `/uploads` на локальный API.

Сборка и тесты запускаются отдельно в каждой папке командами `npm run build` и `npm test`.

## Документация

[Техническое задание](https://docs.google.com/document/d/1d4o9Sb9o6lxXuqdEgKe4eRlH2s7gKrh0icJ3gyv2FD4/edit?tab=t.0#heading=h.ynonjn54b672) <br>
[Макет](https://www.figma.com/design/bKwOakHJI7Z2mh2zVCBphP/SkillSwap---Для-разработчиков?node-id=0-1&p=f&t=HH7S4bYwVVtxLM6z-0)

## Основные ветки

- `main` — стабильная, протестированная версия приложения (MVP). Прямой пуш запрещён. Мерж осуществляется только после прохождения всех тестов.
- `dev` — общая ветка разработки. Содержит актуальные изменения и обновляется по завершению недельных итераций.

---

## Недельный процесс разработки

Каждая неделя работы оформляется отдельной веткой `weekN`, которая создаётся от `dev`. Эта ветка включает:

- все инфраструктурные изменения (например, настройку базы данных, логгера, .env),
- pull request'ы студентов за текущую неделю.

### Шаги:

#### 1. Создание ветки недели (выполняется наставником)

```bash
git checkout dev
git pull origin dev
git checkout -b week1
git push origin week1
```

В эту ветку добавляются инфраструктурные изменения. Они могут быть оформлены через отдельный PR или пушем напрямую.

#### 2. Работа студентов

Каждый студент создаёт персональную ветку от `week1`:

```bash
git checkout week1
git pull origin week1
git checkout -b week1-username
git push origin week1-username
```

Работа выполняется в этой ветке.

#### 3. Отправка на проверку

В конце недели создаётся pull request из `week1-username` в `week1`.

После прохождения линтера и ревью изменения мержатся в `week1`.

#### 4. Финальный мерж недели

После завершения всех PR в `week1`, наставник мержит `week1` в `dev`:

```bash
git checkout dev
git pull origin dev
git merge week1
git push origin dev
```

---

## Политика веток и CI

- Прямой пуш в `main` и `dev` запрещён.
- Все изменения происходят через pull request'ы.
- Ветка `main` запускает полный набор проверок:
  - `lint`
  - `unit тесты`
  - `e2e тесты`
- В остальных ветках запускается только `lint`.

---

## CI-проверки

- Для PR в `main` — полный набор тестов.
- Для всех остальных веток — только линтер (`npm run lint`).

---

## Обновление локальных веток

После мержей студенты обновляют свои ветки при необходимости:

```bash
git checkout week1-username
git pull origin week1
```

---

## Пример именования веток

- Ветка недели: `week1`
- Ветка студента: `week1-johndoe`

---

## Проверка заданий

- Ревью проводится по pull request'ам в ветку `weekN`.
- Итоговый merge недели осуществляется наставником в ветку `dev`.

## Сидинг городов

Запусти PostgreSQL, настрой подключение в `.env` и убедись, что таблица
`cities` уже создана. Затем выполни из `backend/`:

```bash
npm run seed:cities
```

Команда добавляет недостающие города из JSON в репозитории. При повторном
запуске существующие записи и их ID сохраняются.

## Вход через Яндекс (OAuth 2.0)

1. Создайте приложение на [oauth.yandex.ru](https://oauth.yandex.ru/) и включите
   доступ к email (`login:email`) и основной информации (`login:info`).
2. Укажите Redirect URI, например
   `http://localhost:3000/auth/yandex/callback`.
3. Заполните переменные в `backend/.env`:

```dotenv
YANDEX_CLIENT_ID=...
YANDEX_CLIENT_SECRET=...
YANDEX_CALLBACK_URL=http://localhost:3000/auth/yandex/callback
FRONTEND_URL=http://localhost:8080
```

Эндпоинты:

- `GET /auth/yandex/login` — редирект на страницу авторизации Яндекса;
- `GET /auth/yandex/callback` — завершает вход и редиректит на фронтенд;
- `POST /auth/oauth/link` — явно привязывает Яндекс к текущему пользователю.

Привязки хранятся в таблице `oauth_accounts` с уникальным ограничением
`(provider, providerId)`. При повторном входе пользователь ищется по этой паре,
а не по email, поэтому смена email в Яндексе не создаёт новый пустой профиль.

Сценарии callback:

1. Привязка уже есть — вход в связанный аккаунт, локальный email не меняется.
2. Привязки нет, а email занят — редирект на
   `FRONTEND_URL/oauth/callback?error=oauth_account_link_required&provider=yandex&email=...&linkToken=...`.
   Фронтенд должен предложить войти в существующий аккаунт по паролю, после чего
   вызвать `POST /auth/oauth/link` с `Authorization: Bearer <accessToken>` и телом
   `{ "linkToken": "..." }`. Токен привязки действует 10 минут.
3. Ни привязки, ни пользователя с таким email нет — пользователь и привязка
   создаются в одной транзакции, после чего фронтенд получает токены.

Для production-базы примените миграцию:

```bash
npm run migration:run
```

`YANDEX_CLIENT_SECRET` хранится только в `.env` и не должен попадать в
репозиторий. Если секрет уже был закоммичен, перевыпустите его в кабинете
Яндекса.

## Запуск через Docker

В корне проекта находится `docker-compose.yml` с четырьмя сервисами:

- `db` — PostgreSQL 16 с volume для данных;
- `redis` — Redis для очереди BullMQ;
- `mailpit` — локальный SMTP-сервер и веб-интерфейс для писем;
- `backend` — NestJS-приложение из production-сборки (`dist`).

Compose собирает API из `backend/Dockerfile`. Клиент запускайте отдельно из `frontend/` по инструкции выше.

```bash
# Собрать образы и запустить приложение с БД, Redis и Mailpit
docker compose up --build -d

# Приложение:     http://localhost:3000
# Swagger:        http://localhost:3000/api/docs
# Письма:         http://localhost:8025
# Логи backend:   docker compose logs -f backend

# Остановить контейнеры
docker compose down

# Остановить и удалить БД, Redis и загруженные файлы
docker compose down -v
```

Compose читает переменные из корневого `.env` (файл не обязателен — предусмотрены
значения по умолчанию). Порт приложения задаётся через `PORT`, порт
PostgreSQL на хосте — через `DB_PORT_HOST`. Значения по умолчанию и секреты
из `backend/.env.example` подходят только для локального запуска: на сервере их
нужно заменить. Локально compose запускает приложение с `NODE_ENV=development`,
чтобы схема создавалась автоматически.

В compose очередь BullMQ включена по умолчанию (`QUEUE_ENABLED=true`) и
использует сервис `redis`. Письма отправляются в Mailpit (`MAIL_ENABLED=true`,
`MAIL_HOST=mailpit`, `MAIL_PORT=1025`); интерфейс доступен на
http://localhost:8025. Для реального SMTP переопределите `MAIL_*` в
корневом `.env`.

При старте контейнер применяет миграции, если в образе есть
`dist/database/data-source.js`. Если миграций в текущей ветке ещё нет,
схема создаётся через `synchronize` в `development`-режиме. Для
production-запуска:

```env
NODE_ENV=production
DB_SYNCHRONIZE=false
RUN_MIGRATIONS=true
```

`RUN_MIGRATIONS` также можно выставить в `false`, если миграции
применяются отдельной командой или на этапе деплоя.

Загруженные пользователями файлы сохраняются в volume `uploads_data`,
данные PostgreSQL — в `postgres_data`.

### Начальные данные в контейнере

После запуска БД можно наполнить её начальными данными:

```bash
docker compose exec backend npm run seed:categories:prod
docker compose exec backend npm run seed:admin:prod
```

Для администратора задайте `ADMIN_EMAIL` и `ADMIN_PASSWORD` в `.env` до
запуска контейнеров.
## Миграции базы данных

Выполняйте команды из `backend/`.

На продакшене `synchronize` отключён, поэтому схема БД изменяется только
миграциями TypeORM. Общий DataSource для CLI находится в
`src/database/data-source.ts` и использует те же переменные окружения, что и
приложение (файл `.env` загружается автоматически).

```bash
# Сгенерировать миграцию по текущим изменениям сущностей
npm run migration:generate -- src/database/migrations/AddSomething

# Применить все неприменённые миграции
npm run migration:run

# Откатить последнюю применённую миграцию
npm run migration:revert

# Создать пустую миграцию для ручных изменений
npm run migration:create -- src/database/migrations/ManualMigration

# Показать статус миграций
npm run migration:show
```

Перед запуском скриптов PostgreSQL должен быть доступен по параметрам из
`.env` (или по значениям по умолчанию из `src/config/db.config.ts`).
Если локальная БД уже была создана через `synchronize`, перед первым
`migration:run` её нужно очистить: иначе начальная миграция не сможет
создать уже существующие таблицы.

## Очередь писем на BullMQ

Регистрация и заявки на обмен не ждут SMTP. Приложение добавляет задачу в
очередь `email` в Redis и сразу отвечает клиенту, а отдельный
`EmailWorkerService` забирает задачу и отправляет письмо. Если SMTP временно
недоступен, BullMQ повторяет попытку с экспоненциальной задержкой.

Что отправляется через очередь:

- подтверждение регистрации (`registration-confirmation-<userId>`);
- уведомление получателю о новой заявке (`request-<id>-new`);
- уведомление отправителю о принятии или отклонении заявки
  (`request-<id>-accepted` / `request-<id>-rejected`).

### Локальный запуск

1. Поднимите Redis и SMTP-заглушку Mailpit:

   ```bash
   docker compose up -d redis mailpit
   ```

2. Создайте `backend/.env` из `backend/.env.example` и включите очередь и
   отправку:

   ```dotenv
   QUEUE_ENABLED=true
   REDIS_HOST=localhost
   REDIS_PORT=6379
   MAIL_ENABLED=true
   MAIL_HOST=127.0.0.1
   MAIL_PORT=1025
   MAIL_SECURE=false
   ```

3. Запустите API из `backend/` и откройте Mailpit:

   ```bash
   cd backend
   npm run start:dev
   ```

   Письма видны на [http://localhost:8025](http://localhost:8025).

Если Redis не запущен, приложение всё равно стартует: `QUEUE_ENABLED=false`
отключает очередь, а письмо отправляется напрямую. При включённой очереди и
недоступном Redis `MailService` логирует ошибку и также переходит на прямую
отправку, поэтому регистрация не завершается ошибкой из-за почты.

### Переменные окружения

| Переменная                    | По умолчанию                       | Назначение                                                 |
| ----------------------------- | ---------------------------------- | ---------------------------------------------------------- |
| `QUEUE_ENABLED`               | `false` без Redis-настроек         | Включает BullMQ                                            |
| `REDIS_URL`                   | —                                  | `redis://user:pass@host:6379/0`; приоритетнее `REDIS_HOST` |
| `REDIS_HOST` / `REDIS_PORT`   | `localhost` / `6379`               | Подключение к Redis                                        |
| `REDIS_PASSWORD` / `REDIS_DB` | — / `0`                            | Пароль и номер БД Redis                                    |
| `EMAIL_QUEUE_NAME`            | `email`                            | Имя очереди                                                |
| `EMAIL_QUEUE_ATTEMPTS`        | `3`                                | Всего попыток обработки задачи                             |
| `EMAIL_QUEUE_BACKOFF_MS`      | `1000`                             | Базовая задержка экспоненциального повтора                 |
| `EMAIL_QUEUE_CONCURRENCY`     | `1`                                | Сколько писем Worker обрабатывает одновременно             |
| `MAIL_ENABLED`                | `false`                            | `true` — реальная отправка, `false` — только запись в лог  |
| `MAIL_HOST` / `MAIL_PORT`     | `smtp.example.com` / `465`         | SMTP-сервер                                                |
| `MAIL_SECURE`                 | `true` для 465                     | SSL для 465, `false` для STARTTLS/Mailpit                  |
| `MAIL_USER` / `MAIL_PASSWORD` | —                                  | Учётные данные SMTP                                        |
| `MAIL_FROM`                   | `"No Reply" <noreply@example.com>` | Адрес отправителя                                          |

Завершённые задачи удаляются автоматически (24 часа или 1000 задач), неудачные
хранятся 7 дней (до 5000 задач). Worker запускается в том же процессе, что и
API; для горизонтального масштабирования его можно вынести в отдельный запуск
`EmailWorkerService` без изменения producer-а.
