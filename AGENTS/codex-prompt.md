# ТЗ для КОДЕКСА — бэкенд-модули супер-аппа «МЫ»

Скопируй всё ниже и отдай Кодексу.

---

Ты пишешь **бэкенд-модули** для супер-аппа «МЫ» (совместная жизнь: пары/семьи/друзья).
Работаешь строго по контракту: `packages/contract/CONTRACT.md` — это закон. Не выдумывай поля и эндпоинты.

## Стек (не меняй)
- Node.js (ESM, `"type": "module"`)
- Fastify
- better-sqlite3
- bcrypt для паролей, jsonwebtoken для JWT
- порт 3000

## Что УЖЕ делает ядро (его пишет другой агент — не трогай)
Тебе предоставляются готовые модули из `apps/api/src/core/`:
- `db.js` — экземпляр better-sqlite3 + все таблицы из контракта (миграции). Импортируй `import { db } from '../core/db.js'`.
- `bus.js` — реалтайм-шина. `import { bus } from '../core/bus.js'`; вызывай `bus.emit(space_id, { type, space_id, payload })` после каждой записи.
- `auth.js` — middleware `requireAuth` (кладёт `request.user = { id, email, name }`). Навешен глобально на твои роуты.
- `guards.js` — `requireMember(request, spaceId)` бросает 403, если юзер не участник пространства. Вызывай в начале каждого хендлера.

## Твоя зона — РОВНО эти роутеры в `apps/api/src/modules/`
Создай файлы-плагины Fastify, каждый экспортирует `export default async function (fastify) {...}`:

1. `finance.js`
   - `GET  /spaces/:id/transactions`
   - `POST /spaces/:id/transactions`  — валидируй: amount>0 (целое, копейки), split — объект долей в % суммой 100
   - `GET  /spaces/:id/balance` — посчитай net по каждому участнику: сколько заплатил минус его доля во всех тратах. Формат из контракта.
   - после POST: `bus.emit(spaceId, { type: 'tx.created', space_id: spaceId, payload: tx })`

2. `tasks.js`
   - `GET /spaces/:id/tasks`, `POST /spaces/:id/tasks`, `PATCH /spaces/:id/tasks/:taskId`
   - события `task.created` / `task.updated`

3. `social.js`
   - `GET /spaces/:id/posts`, `POST /spaces/:id/posts`
   - событие `post.created`

4. `calendar.js`
   - `GET /spaces/:id/events`, `POST /spaces/:id/events`
   - событие `event.created`

## Требования
- Каждый хендлер: сначала `await requireMember(request, request.params.id)`.
- ID генерируй через `crypto.randomUUID()`. Время — `Date.now()`.
- Ошибки — в формате контракта `{ error: { code, message } }`. Используй коды VALIDATION/NOT_FOUND/FORBIDDEN.
- Никаких прямых обращений к WebSocket — только через `bus.emit`.
- Не трогай файлы в `src/core/`, `src/server.js`, фронт.
- Зарегистрируй свои плагины подсказкой в комментарии вверху `server.js` НЕ нужно — ядро подхватит `src/modules/*.js` автоматически.

## Definition of Done
- `npm run dev` стартует без ошибок.
- Все перечисленные эндпоинты отвечают по контракту.
- Расчёт `/balance` корректен на примере: двое, трата 1000 (поровну, заплатил A) → A: +500, B: −500.
- После каждой записи летит нужное WS-событие.

Если в контракте чего-то не хватает для реализации — НЕ додумывай, верни список вопросов.
