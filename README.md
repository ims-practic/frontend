# IMS Frontend

React + TypeScript + Vite — интерфейс Industrial Equipment Monitoring System.

## Запуск

```bash
pnpm install
pnpm dev
```

Менеджер пакетов: pnpm (зафиксирован в `packageManager` в package.json).

Приложение: http://localhost:5173. Backend API: http://localhost:8000 (репозиторий `backend`).

## Структура каркаса

- `src/pages/` — страницы Dashboard, Equipment, Sensors, Statistics, Notifications, Event Log, Login.
- `src/App.tsx` — маршрутизация (react-router-dom) и боковая навигация.
- `src/styles.css` — тёмная индустриальная тема: переменные цветов, карточки, навигация.

Визуальный стиль и наполнение страниц — предмет дальнейшей разработки фронтенд-направлением.