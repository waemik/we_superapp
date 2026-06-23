// Ядро: роуты /auth/*. Ведёт Claude.
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { db } from './db.js';
import { signToken, requireAuth } from './auth.js';
import { validateInitData } from './telegram.js';

export default async function authRoutes(fastify) {
  // Вход через Telegram Mini App: фронт шлёт window.Telegram.WebApp.initData
  fastify.post('/auth/telegram', async (request, reply) => {
    const { initData } = request.body || {};
    const tgUser = validateInitData(initData);
    if (!tgUser) {
      return reply.code(401).send({ error: { code: 'UNAUTHORIZED', message: 'Невалидный initData' } });
    }
    let row = db.prepare('SELECT * FROM users WHERE telegram_id = ?').get(tgUser.id);
    if (!row) {
      const name = [tgUser.first_name, tgUser.last_name].filter(Boolean).join(' ') || tgUser.username || 'Без имени';
      const id = crypto.randomUUID();
      db.prepare('INSERT INTO users (id, telegram_id, name, created_at) VALUES (?,?,?,?)')
        .run(id, tgUser.id, name, Date.now());
      row = { id, name };
    }
    const safe = { id: row.id, name: row.name };
    return { token: signToken(safe), user: safe };
  });

  fastify.post('/auth/register', async (request, reply) => {
    const { email, password, name } = request.body || {};
    if (!email || !password || !name) {
      return reply.code(400).send({ error: { code: 'VALIDATION', message: 'email, password, name обязательны' } });
    }
    const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (exists) {
      return reply.code(400).send({ error: { code: 'VALIDATION', message: 'Email уже занят' } });
    }
    const user = {
      id: crypto.randomUUID(),
      email,
      password_hash: bcrypt.hashSync(password, 10),
      name,
      created_at: Date.now(),
    };
    db.prepare('INSERT INTO users (id, email, password_hash, name, created_at) VALUES (?,?,?,?,?)')
      .run(user.id, user.email, user.password_hash, user.name, user.created_at);
    const safe = { id: user.id, email: user.email, name: user.name };
    return { token: signToken(safe), user: safe };
  });

  fastify.post('/auth/login', async (request, reply) => {
    const { email, password } = request.body || {};
    const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email || '');
    if (!row || !bcrypt.compareSync(password || '', row.password_hash)) {
      return reply.code(400).send({ error: { code: 'VALIDATION', message: 'Неверный email или пароль' } });
    }
    const safe = { id: row.id, email: row.email, name: row.name };
    return { token: signToken(safe), user: safe };
  });

  fastify.get('/auth/me', { preHandler: requireAuth }, async (request) => {
    return { user: request.user };
  });
}
