# MARKENS Messenger

Текущая версия проекта: **v31.21.2**  
Платформа: Windows 10/11 x64 (Electron).

## Скачать
Последний установщик и portable-версия находятся в [GitHub Releases](https://github.com/marksambor0-hue/markensmasanger/releases/latest):
- `MARKENS_Setup_<version>.exe` — установка Windows;
- `MARKENS_Portable_<version>.exe` — запуск без установки.

## Что улучшено в 31.21.2
- Очередь сообщений с сохранением недоставленных записей, автоматическими повторами и ручной повторной отправкой.
- Проверка SDP и более надёжная обработка ICE-кандидатов при WebRTC-соединении.
- Дополнительная проверка входящих вызовов и экранирование содержимого игровых карточек.

## Обновления
HTML OTA обновляет renderer-код, а `electron-updater` обновляет само Windows-приложение через GitHub Releases. Push в `main` запускает автоматические тесты, сборку Setup/Portable и проверку метаданных обновления.
