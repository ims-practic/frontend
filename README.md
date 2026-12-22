# IMS Frontend

React + TypeScript + Vite — интерфейс Industrial Equipment Monitoring System (AGENTS.md §4.2, §8).

## Запуск

```bash
pnpm install
pnpm dev
```

Менеджер пакетов: pnpm (зафиксирован в `packageManager` в package.json).

Приложение: http://localhost:5173. Backend API: http://localhost:8000 (репозиторий `backend`).

## Структура каркаса

- `src/pages/` — страницы из AGENTS.md §8.3: Dashboard, Equipment, Sensors, Statistics, Notifications, Event Log, Login.
- `src/App.tsx` — маршрутизация (react-router-dom) и боковая навигация.
- `src/styles.css` — тёмная индустриальная тема (§8.2): переменные цветов, карточки, навигация.

Визуальный стиль и наполнение страниц — предмет дальнейшей разработки фронтенд-направлением.