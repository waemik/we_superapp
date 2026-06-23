// End-to-end smoke-тест ядра + модулей Кодекса + WS-реалтайма.
// Запуск: node smoke.mjs  (сервер должен слушать :3000)
import WebSocket from 'ws';

const BASE = 'http://localhost:3000';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ✅', m); } else { fail++; console.log('  ❌', m); } };

async function call(path, { method = 'GET', token, body } = {}) {
  const r = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  return { status: r.status, data };
}

const rnd = Math.floor(performance.now() * 1000) % 1_000_000;

console.log('1) Регистрация двух юзеров');
const a = await call('/auth/register', { method: 'POST', body: { email: `a${rnd}@t.io`, password: 'pass1234', name: 'Аня' } });
const b = await call('/auth/register', { method: 'POST', body: { email: `b${rnd}@t.io`, password: 'pass1234', name: 'Боря' } });
ok(a.data.token && a.data.user?.id, 'Аня зарегана, токен есть');
ok(b.data.token && b.data.user?.id, 'Боря зареган, токен есть');
const tA = a.data.token, tB = b.data.token, idA = a.data.user.id, idB = b.data.user.id;

console.log('2) Аня создаёт пространство, Боря вступает');
const sp = await call('/spaces', { method: 'POST', token: tA, body: { name: 'Наша квартира', type: 'flat' } });
ok(sp.status === 201 && sp.data.space?.id, `пространство создано (${sp.status})`);
const spaceId = sp.data.space.id;
const join = await call(`/spaces/${spaceId}/join`, { method: 'POST', token: tB });
ok(join.data.ok === true, 'Боря вступил');
const mem = await call(`/spaces/${spaceId}/members`, { token: tA });
ok(mem.data.members?.length === 2, `участников: ${mem.data.members?.length}`);

console.log('3) WS: Аня подписана, ждём событие от Бори (DoD #3 — реалтайм)');
const ws = new WebSocket(`ws://localhost:3000/ws?token=${tA}`);
const events = [];
await new Promise((res, rej) => {
  const to = setTimeout(() => rej(new Error('WS не открылся за 3с')), 3000);
  ws.on('open', () => { clearTimeout(to); ws.send(JSON.stringify({ type: 'subscribe', space_id: spaceId })); setTimeout(res, 200); });
  ws.on('message', (d) => events.push(JSON.parse(d.toString())));
  ws.on('error', rej);
});

console.log('4) Финансы: Боря добавляет трату 50/50');
const tx = await call(`/spaces/${spaceId}/transactions`, { method: 'POST', token: tB, body: { title: 'Продукты', amount: 100000, paid_by: idB, split: { [idA]: 50, [idB]: 50 } } });
ok(tx.status === 201 && tx.data.transaction?.id, `трата создана (${tx.status})`);
await new Promise(r => setTimeout(r, 300)); // даём WS долететь
ok(events.some(e => e.type === 'tx.created'), 'Аня получила tx.created по WS (без перезагрузки)');

console.log('5) Баланс: Боря заплатил 1000₽, доля 50/50 → Боре должны +500, Аня -500');
const bal = await call(`/spaces/${spaceId}/balance`, { token: tA });
ok(bal.data.balances?.[idB] === 50000, `Боря: ${bal.data.balances?.[idB]} (ждём 50000)`);
ok(bal.data.balances?.[idA] === -50000, `Аня: ${bal.data.balances?.[idA]} (ждём -50000)`);

console.log('6) Задачи: создать + отметить done → WS');
const task = await call(`/spaces/${spaceId}/tasks`, { method: 'POST', token: tA, body: { title: 'Помыть посуду', assignee_id: idB } });
ok(task.status === 201 && task.data.task?.id, `задача создана (${task.status})`);
const patch = await call(`/spaces/${spaceId}/tasks/${task.data.task.id}`, { method: 'PATCH', token: tB, body: { done: true } });
ok(patch.data.task?.done === 1, 'задача отмечена done=1');
await new Promise(r => setTimeout(r, 300));
ok(events.some(e => e.type === 'task.created') && events.some(e => e.type === 'task.updated'), 'WS: task.created + task.updated');

console.log('7) Лента + Календарь');
const post = await call(`/spaces/${spaceId}/posts`, { method: 'POST', token: tA, body: { text: 'Всем привет!' } });
ok(post.status === 201, `пост создан (${post.status})`);
const ev = await call(`/spaces/${spaceId}/events`, { method: 'POST', token: tB, body: { title: 'День рождения Ани', start_at: 1800000000000 } });
ok(ev.status === 201, `событие создано (${ev.status})`);
await new Promise(r => setTimeout(r, 300));
ok(events.some(e => e.type === 'post.created'), 'WS: post.created');
ok(events.some(e => e.type === 'event.created'), 'WS: event.created');

console.log('8) Безопасность: чужой без членства не лезет в пространство');
const c = await call('/auth/register', { method: 'POST', body: { email: `c${rnd}@t.io`, password: 'pass1234', name: 'Чужой' } });
const intruder = await call(`/spaces/${spaceId}/transactions`, { token: c.data.token });
ok(intruder.status === 403 && intruder.data.error?.code === 'FORBIDDEN', `чужой получил 403 FORBIDDEN (${intruder.status})`);

ws.close();
console.log(`\n=== ИТОГ: ${pass} ✅ / ${fail} ❌ ===`);
process.exit(fail ? 1 : 0);
