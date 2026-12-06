# MARKENS Messenger

Текущая версия проекта: **v31.21.3**  
Платформа: Windows 10/11 x64 (Electron).

## Скачать
Последний установщик и portable-версия находятся в [GitHub Releases](https://github.com/marksambor0-hue/markensmasanger/releases/latest):
- `MARKENS_Setup_<version>.exe` — установка Windows;
- `MARKENS_Portable_<version>.exe` — запуск без установки.

## Что улучшено
- Очередь сообщений, защита от дублей и повторная отправка после обрыва сети.
- Проверка WebRTC SDP/ICE и HMAC входящих вызовов.
- Ограничены Electron-разрешения, а демонстрация экрана использует явный выбор источника.
- Снижено число резервных запросов звонков при работающем Firebase SSE.

## Обновления
HTML OTA обновляет renderer-код, а `electron-updater` обновляет Windows-приложение через GitHub Releases.

## Примечание по Firebase
Для полной защиты облачных данных нужна отдельная миграция старой клиентской авторизации на Firebase Authentication. Старые правила нельзя просто закрыть: это нарушит совместимость текущих клиентов.
