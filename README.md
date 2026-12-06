# MARKENS Messenger

Текущая версия проекта: **v31.21.1**  
Платформа: Windows 10/11 x64 (Electron).

## Скачать и восстановить приложение
Открой [последний GitHub Release](https://github.com/marksambor0-hue/markensmasanger/releases/latest) и скачай:
- `MARKENS_Setup_<version>.exe` — обычный установщик Windows;
- `MARKENS_Portable_<version>.exe` — portable-версию.

В релизе также публикуются `latest.yml` и `.blockmap`, необходимые для автообновления установленной копии.

## Как работают обновления
- HTML OTA проверяет Firebase и GitHub Raw и обновляет renderer-код без переустановки.
- `electron-updater` проверяет GitHub Releases, автоматически скачивает новую Windows-сборку и устанавливает её при выходе из приложения.
- Push в `main` запускает Windows CI: `npm test`, сборку Setup/Portable и публикацию релиза.

## Разработка
Актуальная точка истины — ветка `main`. Для изменений создаётся отдельная ветка и Pull Request. Перед публикацией должны пройти `npm test` и Windows GitHub Actions. Не заменяй текущий `index.html` старыми ZIP-архивами.
