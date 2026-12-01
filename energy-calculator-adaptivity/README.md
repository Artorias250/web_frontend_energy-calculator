# Каталог электроприборов — лабораторная №7

Адаптивный React SPA с Redux Toolkit, PWA, публичной mock-сборкой для GitHub Pages и Node.js HTTPS-прокси для доступа с телефона к NestJS и MinIO.

- [Полная инструкция: запуск, сертификаты, телефон и 17 скриншотов](frontend/docs/LAB7.md).
- [Описание страниц и логики ЛР6](frontend/README.md).
- [Методичка преподавателя](PWA.md).
- [Deployment-диаграмма StarUML](frontend/docs/lab7-deployment.mdj).

Из `frontend`: `npm run build` — локальная сборка, `npm run build:pages` — только mock для Pages. Из корня: `npm run certs:create -- --ip <Wi-Fi-IP>` и `npm run start:https`. Настоящий NestJS запускается отдельно через `npm run start:dev`.

GitHub Actions workflow размещён уровнем выше, в корне Git-репозитория: `.github/workflows/pages.yml`. Подготовка к публикации завершена; push и включение Pages выполняются владельцем репозитория.
