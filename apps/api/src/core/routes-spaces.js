// Ядро: роуты /spaces/* (создание, вступление, участники). Ведёт Claude.
// Модульные роуты (transactions/tasks/...) пишет Кодекс отдельно.
import crypto from 'node:crypto';
import { db } from './db.js';
import { requireMember } from './guards.js';

const TYPES = ['couple', 'family', 'friends', 'flat'];

export default async function spacesRoutes(fastify) {
  // мои пространства
  fastify.get('/spaces', async (request) => {
    const spaces = db
      .prepare(
        `SELECT s.* FROM spaces s
         JOIN space_members m ON m.space_id = s.id
         WHERE m.user_id = ?
         ORDER BY s.created_at DESC`
      )
      .all(request.user.id);
    return { spaces };
  });

  // создать пространство
  fastify.post('/spaces', async (request, reply) => {
    const { name, type } = request.body || {};
    if (!name || !TYPES.includes(type)) {
      return reply.code(400).send({
        error: { code: 'VALIDATION', message: 'name обязателен, type ∈ couple|family|friends|flat' },
      });
    }
    const now = Date.now();
    const space = { id: crypto.randomUUID(), name, type, owner_id: request.user.id, created_at: now };
    const insertSpace = db.prepare(
      'INSERT INTO spaces (id, name, type, owner_id, created_at) VALUES (?,?,?,?,?)'
    );
    const insertMember = db.prepare(
      'INSERT INTO space_members (id, space_id, user_id, role, joined_at) VALUES (?,?,?,?,?)'
    );
    db.exec('BEGIN');
    try {
      insertSpace.run(space.id, space.name, space.type, space.owner_id, space.created_at);
      insertMember.run(crypto.randomUUID(), space.id, request.user.id, 'owner', now);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
    return reply.code(201).send({ space });
  });

  // детали пространства + участники
  fastify.get('/spaces/:id', async (request, reply) => {
    try {
      await requireMember(request, request.params.id);
    } catch (e) {
      return reply.code(e.status).send({ error: { code: e.code, message: e.message } });
    }
    const space = db.prepare('SELECT * FROM spaces WHERE id = ?').get(request.params.id);
    const members = membersOf(request.params.id);
    return { space, members };
  });

  // вступить по id (MVP: открыто по ссылке-id)
  fastify.post('/spaces/:id/join', async (request, reply) => {
    const space = db.prepare('SELECT id FROM spaces WHERE id = ?').get(request.params.id);
    if (!space) {
      return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Пространство не найдено' } });
    }
    const already = db
      .prepare('SELECT id FROM space_members WHERE space_id = ? AND user_id = ?')
      .get(request.params.id, request.user.id);
    if (!already) {
      db.prepare(
        'INSERT INTO space_members (id, space_id, user_id, role, joined_at) VALUES (?,?,?,?,?)'
      ).run(crypto.randomUUID(), request.params.id, request.user.id, 'member', Date.now());
    }
    return { ok: true };
  });

  // участники
  fastify.get('/spaces/:id/members', async (request, reply) => {
    try {
      await requireMember(request, request.params.id);
    } catch (e) {
      return reply.code(e.status).send({ error: { code: e.code, message: e.message } });
    }
    return { members: membersOf(request.params.id) };
  });
}

function membersOf(spaceId) {
  return db
    .prepare(
      `SELECT u.id, u.name, u.email, m.role, m.joined_at
       FROM space_members m JOIN users u ON u.id = m.user_id
       WHERE m.space_id = ?
       ORDER BY m.joined_at ASC`
    )
    .all(spaceId);
}
