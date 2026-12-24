# Huawei Watch Fit 3 — цифровой циферблат

Минималистичный AMOLED-циферблат для экрана Huawei Watch Fit 3 480 × 408:

- цифровое время и дата;
- пульс, шаги и заряд батареи;
- отдельная always-on версия;
- PNG-ассеты для Huawei Theme Studio.

## Пересборка

Из корня репозитория:

```bash
python3 watch_fit3/render.py
```

Скрипт использует только стандартную библиотеку Python и перезаписывает:

- `preview.png` — превью нормального режима с демонстрационными данными;
- `aod.png` — превью always-on режима;
- `layout.json` — координаты слоёв;
- `assets/background.png` — фон с иконками и подписями;
- `assets/aod_background.png` — чёрный фон always-on режима;
- `assets/digits/` — цифры и двоеточие для времени;
- `assets/date_digits/`, `assets/weeks/`, `assets/months/` — ассеты даты.

## Сборка в Huawei Theme Studio

Официальная инструкция: [Huawei Watch Face codelab](https://developer.huawei.com/consumer/en/codelab/theme-Watchface/index.html).

1. Установите официальную Windows-версию Huawei Theme Studio.
2. Создайте Watch Face. Если Huawei Watch Fit 3 есть в списке устройств, выберите его; иначе выберите Smart Watch и разрешение 408 × 480. Порядок сторон может быть указан как 480 × 408: для Fit 3 нужны 480 пикселей в ширину и 408 в высоту.
3. В Background → Single Res импортируйте `assets/background.png` с позицией `(0, 0)`.
4. Для времени выберите Time → Selected Res и типы HOUR HIGH, HOUR LOW, MINUTE HIGH и MINUTE LOW. Для каждого типа импортируйте все `digit_0.png` … `digit_9.png` из `assets/digits/`.
5. Установите позиции слоёв из `layout.json`:
   - HOUR HIGH: `(66, 92)`;
   - HOUR LOW: `(138, 92)`;
   - MINUTE HIGH: `(282, 92)`;
   - MINUTE LOW: `(354, 92)`.
6. Для двоеточия выберите Time → Single Res, импортируйте `assets/digits/colon.png` и установите позицию `(210, 92)`.
7. Для даты выберите Date → Selected Res → Week и импортируйте `week_1.png` … `week_7.png` из `assets/weeks/`. Позиция: `(151, 48)`.
8. Добавьте Widget → Selected Res для Month, Date High и Date Low:
   - Month: `month_01.png` … `month_12.png` из `assets/months/`, позиция `(277, 48)`;
   - Date High: цифры из `assets/date_digits/`, позиция `(223, 48)`;
   - Date Low: цифры из `assets/date_digits/`, позиция `(241, 48)`.
9. Создайте три виджета: Heart Rate, Steps и Power. Для каждого добавьте Widget → Text со значениями по центру:
   - Heart Rate: центр `x = 90`, `y = 292`, цвет `#FF6E8C`;
   - Steps: центр `x = 240`, `y = 292`, цвет `#6EC8FF`;
   - Power: центр `x = 390`, `y = 292`, цвет `#82EBB4`.
10. Для текстовых значений используйте шрифт `(Recom) Roboto-Medium`, размер около 32 px и центральное выравнивание. Иконки и подписи BPM, STEPS и BATTERY уже находятся на фоне.
11. Для always-on режима откройте AoD Mode, установите `assets/aod_background.png` как Background → Single Res и скопируйте слои времени и даты из нормального режима.
12. Сделайте скриншот превью, нажмите Export и сохраните полученный `.hwt`-пакет.
13. Установите пакет через Huawei Health с аккаунтом Huawei Developers, как описано в официальном codelab.

`preview.png` и `aod.png` показывают целевой дизайн. Итоговый `.hwt` создаётся только Theme Studio; ассеты и `layout.json` не являются готовым установочным пакетом.
