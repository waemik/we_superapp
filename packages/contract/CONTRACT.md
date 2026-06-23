# CONTRACT — единый источник правды

> ⚠️ Это договор между бэком (Кодекс), фронтом (Гемини) и ядром (Claude).
> Никто не добавляет поля/эндпоинты «от себя». Нужно изменение — сначала правим этот файл.
> Ведёт контракт: **Claude**.

Версия: `0.1.0` (MVP)
База URL API: `http://localhost:3000`
Все тела запросов/ответов — JSON. Все ID — строки (uuid v4).
Авторизация: заголовок `Authorization: Bearer <jwt>` для всех эндпоинтов, кроме `/auth/*`.

---

## 1. Модель данных (схема БД)

### users
| поле          | тип     | примечание                          |
|---------------|---------|-------------------------------------|
| id            | TEXT PK | uuid                                |
| email         | TEXT    | уникальный, null для Telegram-юзера  |
| password_hash | TEXT    | bcrypt, null для Telegram-юзера      |
| telegram_id   | INTEGER | уникальный, null для email-юзера     |
| name          | TEXT    | отображаемое имя                    |
| created_at    | INTEGER | unix ms                             |

### spaces (пространства)
| поле       | тип     | примечание                                |
|------------|---------|-------------------------------------------|
| id         | TEXT PK | uuid                                      |
| name       | TEXT    | «Наша квартира»                           |
| type       | TEXT    | `couple` \| `family` \| `friends` \| `flat` |
| owner_id   | TEXT    | FK users.id                               |
| created_at | INTEGER | unix ms                                   |

### space_members (кто в пространстве)
| поле     | тип     | примечание              |
|----------|---------|-------------------------|
| id       | TEXT PK | uuid                    |
| space_id | TEXT    | FK spaces.id            |
| user_id  | TEXT    | FK users.id             |
| role     | TEXT    | `owner` \| `member`     |
| joined_at| INTEGER | unix ms                 |

### transactions (модуль Финансы)
| поле        | тип     | примечание                         |
|-------------|---------|------------------------------------|
| id          | TEXT PK | uuid                               |
| space_id    | TEXT    | FK spaces.id                       |
| author_id   | TEXT    | FK users.id (кто внёс)             |
| title       | TEXT    | «Продукты»                         |
| amount      | INTEGER | в копейках, > 0                    |
| paid_by     | TEXT    | FK users.id (кто заплатил)         |
| split       | TEXT    | JSON: { user_id: доля_в_процентах }|
| created_at  | INTEGER | unix ms                            |

### tasks (модуль Задачи/быт)
| поле        | тип     | примечание                         |
|-------------|---------|------------------------------------|
| id          | TEXT PK | uuid                               |
| space_id    | TEXT    | FK spaces.id                       |
| title       | TEXT    | «Помыть посуду»                    |
| assignee_id | TEXT    | FK users.id \| null                |
| done        | INTEGER | 0 \| 1                             |
| due_at      | INTEGER | unix ms \| null                    |
| created_at  | INTEGER | unix ms                            |

### posts (модуль Лента)
| поле       | тип     | примечание              |
|------------|---------|-------------------------|
| id         | TEXT PK | uuid                    |
| space_id   | TEXT    | FK spaces.id            |
| author_id  | TEXT    | FK users.id             |
| text       | TEXT    | контент поста           |
| created_at | INTEGER | unix ms                 |

### events (модуль Календарь)
| поле       | тип     | примечание              |
|------------|---------|-------------------------|
| id         | TEXT PK | uuid                    |
| space_id   | TEXT    | FK spaces.id            |
| title      | TEXT    | «День рождения Ани»     |
| start_at   | INTEGER | unix ms                 |
| created_at | INTEGER | unix ms                 |

---

## 2. REST API

### Auth (без токена)
```
POST /auth/telegram   { initData }                    → { token, user }   // ОСНОВНОЙ вход (Telegram Mini App)
POST /auth/register   { email, password, name }       → { token, user }   // DEV/браузер-режим
POST /auth/login      { email, password }             → { token, user }   // DEV/браузер-режим
GET  /auth/me                                          → { user }         (с токеном)
```

> **Telegram-вход (основной):** фронт-TWA берёт `window.Telegram.WebApp.initData` (строка)
> и шлёт `POST /auth/telegram { initData }`. Бэк проверяет HMAC-подпись по `BOT_TOKEN`,
> создаёт/находит юзера по `telegram_id`, возвращает наш JWT. Дальше всё как обычно (Bearer-токен).
> Email/пароль остаются для разработки и демо вне Telegram.

### Spaces (ядро)
```
GET  /spaces                                  → { spaces: [...] }       // мои пространства
POST /spaces          { name, type }          → { space }
GET  /spaces/:id                              → { space, members: [...] }
POST /spaces/:id/join { }                     → { ok: true }            // вступить по id (MVP)
GET  /spaces/:id/members                      → { members: [...] }
```

### Финансы
```
GET  /spaces/:id/transactions                 → { transactions: [...] }
POST /spaces/:id/transactions { title, amount, paid_by, split } → { transaction }
GET  /spaces/:id/balance                      → { balances: { user_id: net_amount } }
                                                 // + значит «ему должны», − «он должен»
```

### Задачи
```
GET  /spaces/:id/tasks                         → { tasks: [...] }
POST /spaces/:id/tasks   { title, assignee_id?, due_at? } → { task }
PATCH /spaces/:id/tasks/:taskId { done?, assignee_id?, title? } → { task }
```

### Лента
```
GET  /spaces/:id/posts                         → { posts: [...] }
POST /spaces/:id/posts   { text }              → { post }
```

### Календарь
```
GET  /spaces/:id/events                        → { events: [...] }
POST /spaces/:id/events  { title, start_at }   → { event }
```

### Формат ошибок (единый)
```
HTTP 4xx/5xx  → { error: { code: string, message: string } }
коды: UNAUTHORIZED, NOT_FOUND, VALIDATION, FORBIDDEN, INTERNAL
```

---

## 3. WebSocket (реалтайм) — ведёт Claude

URL: `ws://localhost:3000/ws?token=<jwt>`

После подключения клиент шлёт:
```json
{ "type": "subscribe", "space_id": "<id>" }
```

Сервер шлёт события при изменениях в этом пространстве:
```json
{ "type": "tx.created",    "space_id": "...", "payload": { ...transaction } }
{ "type": "task.created",  "space_id": "...", "payload": { ...task } }
{ "type": "task.updated",  "space_id": "...", "payload": { ...task } }
{ "type": "post.created",  "space_id": "...", "payload": { ...post } }
{ "type": "event.created", "space_id": "...", "payload": { ...event } }
{ "type": "presence",      "space_id": "...", "payload": { "online": ["user_id", ...] } }
```

Правило: **бэк (Кодекс) после успешной записи в БД вызывает `bus.emit(space_id, event)`**
из ядра (`packages`/модуль шины, который пишет Claude). Кодекс не лезет в сокеты напрямую.

---

## 4. Границы ответственности

- **Claude (ядро):** `/auth/*`, `/spaces/*` (кроме модульных), WS-шина `bus`, JWT-middleware, схема БД (миграции), формат ошибок.
- **Кодекс (бэк-модули):** роутеры transactions / tasks / posts / events + расчёт `/balance`. Использует `db` и `bus` из ядра.
- **Гемини (фронт):** всё в `apps/web`. Берёт данные только через REST + WS, описанные здесь. Никаких прямых обращений к БД.

## 5. Definition of Done для MVP
1. Регистрация/логин работают, токен сохраняется.
2. Можно создать пространство, увидеть его участников.
3. В Финансах: добавить трату → она появляется у второго участника **без перезагрузки** (WS).
4. В Задачах: создать/отметить задачу → реалтайм-обновление.
5. Лента и Календарь: создать запись → реалтайм-обновление.
