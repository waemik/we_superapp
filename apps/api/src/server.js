// Ядро: сборка сервера. Ведёт Claude.
// Подхватывает core-роуты + автоматически все модули Кодекса из src/modules/*.js.
import Fastify from 'fastify';
import websocket from '@fastify/websocket';
import fastifyStatic from '@fastify/static';
import { readdirSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

import './core/db.js'; // инициализация БД/миграций
import { requireAuth } from './core/auth.js';
import authRoutes from './core/routes-auth.js';
import spacesRoutes from './core/routes-spaces.js';
import { registerWs } from './core/ws.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

const app = Fastify({ logger: true });
await app.register(websocket);

// Пустое тело при Content-Type: application/json трактуем как {} —
// фронт шлёт так POST-ы без полезной нагрузки (например /spaces/:id/join).
// Контракт допускает `{ }`, иначе Fastify падает с FST_ERR_CTP_EMPTY_JSON_BODY (500).
app.addContentTypeParser('application/json', { parseAs: 'string' }, (req, body, done) => {
  if (!body || !body.trim()) return done(null, {});
  try {
    done(null, JSON.parse(body));
  } catch (e) {
    e.statusCode = 400;
    done(e, undefined);
  }
});

// Единый обработчик ошибок в формате контракта { error: { code, message } }
app.setErrorHandler((err, request, reply) => {
  if (err.status && err.code) {
    return reply.code(err.status).send({ error: { code: err.code, message: err.message } });
  }
  request.log.error(err);
  return reply.code(500).send({ error: { code: 'INTERNAL', message: 'Внутренняя ошибка' } });
});

// CORS для локальной разработки (фронт на 5173)
app.addHook('onRequest', async (request, reply) => {
  reply.header('Access-Control-Allow-Origin', '*');
  reply.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  reply.header('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  if (request.method === 'OPTIONS') reply.code(204).send();
});

// --- Публичные роуты (без токена) ---
await app.register(authRoutes);

// --- WebSocket ---
registerWs(app);

// --- Защищённые роуты (требуют JWT) ---
await app.register(async (secured) => {
  secured.addHook('preHandler', requireAuth);

  // ядро: пространства
  await secured.register(spacesRoutes);

  // модули Кодекса: автоподхват src/modules/*.js
  const modulesDir = join(__dirname, 'modules');
  if (existsSync(modulesDir)) {
    for (const file of readdirSync(modulesDir)) {
      if (file.endsWith('.js')) {
        const mod = await import(pathToFileURL(join(modulesDir, file)).href);
        if (typeof mod.default === 'function') {
          await secured.register(mod.default);
          app.log.info(`module loaded: ${file}`);
        }
      }
    }
  }
});

// --- Отдача собранного фронта (один origin для Telegram Mini App) ---
// Фронт Vite билдится в apps/web/dist. Раздаём статику + SPA-fallback на index.html,
// чтобы UI, REST и WS жили на одном адресе → один туннель, без CORS.
const webDist = join(__dirname, '..', '..', 'web', 'dist');
if (existsSync(webDist)) {
  // wildcard:true — отдаём ЛЮБОЙ существующий файл динамически (а не снимок на старте),
  // иначе после пересборки фронта новые хешированные ассеты отдавались бы как index.html (MIME-краш).
  // no-store — чтобы клиент (особенно Telegram WebView на телефоне) не залипал на старом кэше.
  await app.register(fastifyStatic, {
    root: webDist,
    wildcard: true,
    setHeaders: (res) => res.setHeader('Cache-Control', 'no-store'),
  });
  // Любой GET не-API пути отдаёт index.html (клиентский роутинг react-router).
  app.setNotFoundHandler((request, reply) => {
    if (request.method === 'GET' && !request.url.startsWith('/auth') &&
        !request.url.startsWith('/spaces') && !request.url.startsWith('/ws')) {
      return reply.header('Cache-Control', 'no-store').sendFile('index.html');
    }
    return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Не найдено' } });
  });
} else {
  app.log.warn('apps/web/dist не найден — фронт не собран (npm run build в apps/web)');
}

const PORT = process.env.PORT || 3000;
app.listen({ port: PORT, host: '0.0.0.0' }).catch((e) => {
  app.log.error(e);
  process.exit(1);
});
