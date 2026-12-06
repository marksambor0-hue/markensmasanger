# MARKENS — восстановление и выпуск обновлений

## Восстановление на компьютере
1. Открой страницу релизов: https://github.com/marksambor0-hue/markensmasanger/releases/latest
2. Скачай `MARKENS_Setup_<version>.exe` и запусти установщик.
3. Для запуска без установки используй `MARKENS_Portable_<version>.exe`.

## Автообновления
Изменения проходят через отдельную ветку и Pull Request. После проверки Windows CI изменения объединяются в `main`. GitHub Actions запускает Windows x64-сборку и публикует GitHub Release с установщиком, `latest.yml` и `.blockmap`.

Установленный MARKENS использует:
- HTML OTA из Firebase и GitHub Raw для быстрых обновлений интерфейса;
- `electron-updater` из GitHub Releases для обновления полноценного Windows-приложения.

## Важно
- Не загружай старые ZIP поверх актуальных исходников.
- Не публикуй API-ключи, Firebase secrets или пароли в репозитории.
- Windows CI зелёный — это проверка исходников и сборки, а не полное ручное тестирование звонков, камеры и микрофона.
- Gemini-автоматизация в этом репозитории отключена.
