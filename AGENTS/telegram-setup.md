# Настройка Telegram Mini App (делает человек, не агент)

Это нужно один раз, чтобы аппка открывалась внутри Telegram.

## 1. Создать бота
1. Напиши [@BotFather](https://t.me/BotFather) → `/newbot` → имя и username.
2. Получишь **BOT_TOKEN** → положи в `apps/api/.env` (`BOT_TOKEN=...`).

## 2. HTTPS-туннель для фронта (на время разработки)
Mini App грузится только по https. Локальный Vite (http://localhost:5173) надо прокинуть наружу.
Варианты:
- **cloudflared:** `cloudflared tunnel --url http://localhost:5173`
- **ngrok:** `ngrok http 5173`

Получишь публичный https-URL (например `https://xxxx.trycloudflare.com`).

> API (порт 3000) тоже должен быть доступен фронту. Либо тоже прокинь туннелем,
> либо для первых тестов гоняй email-режим в обычном браузере.

## 3. Привязать Mini App к боту
В @BotFather: `/newapp` (или Bot Settings → Web App / Menu Button) → укажи https-URL фронта.

## 4. Проверка
Открой бота в Telegram → кнопка меню/`/start` → аппка открывается, вход происходит
молча через initData (без формы email).

## Память-ремайндеры
- У тебя уже есть `habit-coach-twa` — можно подсмотреть рабочую настройку туннеля/BotFather оттуда.
- Боты «Сторож» и «Снайпер» не различить по PID/CommandLine — будь аккуратен, если запускаешь рядом ещё ботов.
