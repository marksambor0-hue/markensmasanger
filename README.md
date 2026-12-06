# MARKENS Messenger

Текущая версия проекта: **v31.21.3**  
Платформа: Windows 10/11 x64 (Electron).

## Скачать
Последний установщик и portable-версия находятся в [GitHub Releases](https://github.com/marksambor0-hue/markensmasanger/releases/latest):
- `MARKENS_Setup_<version>.exe` — установка Windows;
- `MARKENS_Portable_<version>.exe` — запуск без установки.

## Что улучшено
- Надёжная очередь сообщений с автоматическими и ручными повторами.
- Проверка WebRTC SDP/ICE и HMAC входящих вызовов.
- Electron-разрешения ограничены локальным окном MARKENS.
- Демонстрация экрана показывает пользователю выбор монитора/окна вместо автоматического захвата первого источника.

## Обновления
HTML OTA обновляет renderer-код, а `electron-updater` обновляет Windows-приложение через GitHub Releases. Push в `main` запускает автоматические тесты, сборку Setup/Portable и проверку метаданных обновления.
