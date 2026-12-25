# SkillSwap

SkillSwap — учебный сервис для обмена навыками. Пользователи создают
предложения, ищут навыки по категориям, добавляют их в избранное и отправляют
заявки на обмен. Проект включает профили пользователей, JWT-авторизацию,
вход через Яндекс, загрузку изображений и уведомления.

## Стек и структура

- `backend/` — API на NestJS и TypeScript, PostgreSQL и TypeORM, Swagger,
  Socket.IO, очередь писем BullMQ и Nodemailer. Защитные HTTP-заголовки
  устанавливает Helmet; лимит запросов — NestJS Throttler.
- `frontend/` — клиент на React, TypeScript и Vite, Redux Toolkit,
  React Router; компоненты представлены в Storybook.
- `docker-compose.yml` — PostgreSQL 16, Redis 7, Mailpit и backend.
- `.github/workflows/ci.yml` — проверки backend в GitHub Actions.

В корне нет `package.json`: команды npm выполняются отдельно в `backend/`
и `frontend/`. Корневой Compose не запускает frontend.

## Требования

- Git, Node.js 22.12+ и npm. Backend Dockerfile использует Node.js 22;
  в CI проверяется Node.js 20.
- PostgreSQL 16 для локального запуска либо Docker с плагином Compose v2.
- Redis и SMTP необязательны для базового запуска: очередь и отправку почты
  можно отключить. Для локальной проверки писем используется Mailpit.

## Локальный запуск

### 1. Получить проект и подготовить окружение

```bash
git clone https://github.com/Pr-month/SkillSwap_50.git
cd SkillSwap_50
# Для текущей учебной итерации:
git switch week6
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Настройте `backend/.env`:

- `NODE_ENV=development`, `PORT=3000`;
- `DB_HOST=localhost`, `DB_PORT=5432`, имя БД, пользователя и пароль;
- `DB_SYNCHRONIZE=false` — в инструкции схема создаётся миграциями;
- `DB_LOGGING=false`, если SQL-логирование не требуется;
- `JWT_ACCESS_SECRET` и `JWT_REFRESH_SECRET` — собственные случайные значения;
- `QUEUE_ENABLED=false` и `MAIL_ENABLED=false` для запуска без Redis/SMTP.

В `frontend/.env` оставьте `VITE_SKILLSWAP_API_URL=/api`. Локальные `.env`
не коммитьте. Полный набор параметров приведён в env-шаблонах приложений.

### 2. Запустить PostgreSQL и подготовить схему

Для запуска только БД выполните **из корня**:

```bash
docker compose --env-file backend/.env up -d db
```

Дождитесь готовности БД (`docker compose --env-file backend/.env ps db`).
Compose создаст базу с именем и учётными данными из `backend/.env`.
`DB_PORT_HOST` задаёт опубликованный порт PostgreSQL; при его изменении
задайте такой же `DB_PORT` для API на хосте. Если PostgreSQL уже установлен,
создайте в нём пустую БД и пользователя самостоятельно; контейнер не нужен.

Далее **из `backend/`**:

```bash
cd backend
npm ci
npm run migration:run
npm run start:dev
```

Миграции рассчитаны на пустую БД. Если существующая схема создавалась через
`synchronize`, используйте отдельную пустую БД или согласуйте её переход на
миграции; не запускайте начальную миграцию поверх уже созданных таблиц.

API: <http://localhost:3000>. Swagger: <http://localhost:3000/api/docs>.
Загруженные файлы доступны по `/uploads/`.

### 3. Запустить frontend

В другом терминале **из корня проекта**:

```bash
cd frontend
npm ci
npm run dev
```

Откройте <http://localhost:8080>. Vite проксирует `/api` на
`http://localhost:3000`, удаляя префикс `/api`; `/uploads` и WebSocket
`/socket.io` также направляются на backend. Если меняете порт API, обновите
целевой адрес в `frontend/vite.config.ts`.

## Начальные данные

Сиды запускаются из `backend/` после подготовки схемы БД. Для администратора
заполните `ADMIN_EMAIL` и `ADMIN_PASSWORD` в `backend/.env`; для тестовых
пользователей добавьте `SEED_USERS_PASSWORD`. Пароли должны содержать не менее
8 символов и занимать не более 72 байт UTF-8.

```bash
npm run seed:categories
npm run seed:cities
npm run seed:admin
npm run seed:users
```

Сиды добавляют недостающие записи, сохраняя существующие. Сид категорий
создаёт 8 родительских и 40 дочерних категорий, сид пользователей — 10 профилей.

Сид навыков пока не наполняет каталог: в текущей ветке
`backend/src/database/seeds/data/skills.seed.data.ts` содержит пустой массив.
`seed:all` также не является полным сидингом: `master.seeding.ts` не запускает
сиды категорий, городов, администратора и пользователей. Для подготовки данных
используйте отдельные команды выше; навыки можно создать через приложение/API.

## Сборка и проверки

Из `backend/`:

```bash
npm run build
npm run start:prod
# Отдельные команды проверок:
npm run lint
npm test
```

`start:prod` запускает `dist/main` после сборки и требует доступной БД и
настроенного окружения. Режим `NODE_ENV=production` задавайте явно; в нём
`DB_SYNCHRONIZE` всегда отключён. `npm run lint` исправляет файлы через `--fix`.

Из `frontend/`:

```bash
npm run build
npm run lint
npm test
npm run storybook
```

Frontend-тесты запускаются Vitest с покрытием; Storybook доступен на порту
6006. `npm run preview` служит для просмотра готовой Vite-сборки и не
использует dev-прокси: для API понадобится отдельная настройка маршрутизации.

### Backend E2E: только отдельная тестовая БД

Создайте **отдельную пустую БД**, отличную от рабочей, и затем из `backend/`:

```bash
cp .env.test.local.example .env.test.local
# Заполните тестовые параметры подключения, JWT и пароли сидов.
npm run test:e2e -- --runInBand
```

Допустимое имя `DB_NAME` — `test` либо имя с суффиксом `_test`.
Загрузчик принудительно устанавливает `NODE_ENV=test`; параметры тестового
файла перекрывают одноимённые переменные процесса. Перед прогоном `globalSetup`
**очищает все таблицы приложения в тестовой БД**, сбрасывает ID и запускает
сиды категорий, городов, администратора и пользователей. В шаблоне включено
`DB_SYNCHRONIZE=true`, чтобы подготовить схему тестовой БД.

Для `ADMIN_EMAIL` используйте отдельный адрес, не совпадающий с email тестовых
пользователей. Задайте `ADMIN_PASSWORD` и `SEED_USERS_PASSWORD` длиной
не менее 8 символов и не более 72 байт UTF-8, `MAIL_ENABLED=false`, `QUEUE_ENABLED=false`.
В текущей ветке преобразование ESM-зависимостей Jest ещё исправляется отдельно
([PR #332](https://github.com/Pr-month/SkillSwap_50/pull/332)); при ошибке
`Unexpected token export` проверьте состояние этого PR. Это не ошибка пароля
или подключения к PostgreSQL.

## Документация

[Техническое задание](https://docs.google.com/document/d/1d4o9Sb9o6lxXuqdEgKe4eRlH2s7gKrh0icJ3gyv2FD4/edit?tab=t.0#heading=h.ynonjn54b672) <br>
[Макет](https://www.figma.com/design/bKwOakHJI7Z2mh2zVCBphP/SkillSwap?node-id=0-1)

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
- Для PR в остальные ветки запускается только `lint` backend.

---

## CI-проверки

- Для PR в `main` — полный набор тестов.
- Для всех остальных веток — только линтер backend (`npm run lint`).
- Автоматических проверок frontend в текущем workflow нет; запускайте их локально.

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
# Из корня: использовать локальные значения Compose (без корневого .env)
# и запустить backend, БД, Redis и Mailpit
docker compose up --build -d

# Приложение:     http://localhost:3000
# Swagger:        http://localhost:3000/api/docs
# Письма:         http://localhost:8025
# Логи backend:   docker compose logs -f backend

# Остановить контейнеры
docker compose down

```

Compose читает переменные из корневого `.env` (файл не обязателен — предусмотрены
значения по умолчанию). Порт приложения задаётся через `PORT`, порт
PostgreSQL на хосте — через `DB_PORT_HOST`. Значения по умолчанию и секреты
из `backend/.env.example` подходят только для локального запуска: на сервере их
нужно заменить. Локально compose запускает приложение с `NODE_ENV=development`,
но схема в текущей ветке создаётся миграциями при старте контейнера.

В compose очередь BullMQ включена по умолчанию (`QUEUE_ENABLED=true`) и
использует сервис `redis`. Письма отправляются в Mailpit (`MAIL_ENABLED=true`,
`MAIL_HOST=mailpit`, `MAIL_PORT=1025`); интерфейс доступен на
http://localhost:8025. Для реального SMTP переопределите `MAIL_*` в
корневом `.env`. Не передавайте `backend/.env` из инструкции локального запуска
в полный Compose без настройки: его `MAIL_ENABLED=false` и `QUEUE_ENABLED=false`
перекроют значения Compose. Для контейнерного backend адрес SMTP — `mailpit`,
а не `localhost`.

При `RUN_MIGRATIONS=auto` entrypoint применяет миграции через
`dist/database/data-source.js` и затем отключает `synchronize`.
В текущей ветке DataSource и начальные миграции уже есть. Для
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
запуска контейнеров. Команды `seed:*:prod` доступны только для категорий
и администратора. Пароли в образ не встраиваются.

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
Если локальная БД уже была создана через `synchronize`, начальная миграция
не сможет создать существующие таблицы. Используйте отдельную пустую БД либо
согласуйте переход с сохранением данных.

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
