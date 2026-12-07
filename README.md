# ATOM для iDrive 7

Игра на виртуальные кредиты, с пятью барабанами и десятью линиями. Кнопка **SPIN** работает с сенсорного экрана и контроллера iDrive. Для начала игры автомобиль должен стоять, а головное устройство должно получать показание скорости.

## Установка в MGU Store

1. Откройте **Settings → Add source**.
2. Введите `leks1107/atom-mgu` и выберите ветку **main**.
3. Откройте **ATOM** и нажмите **Install**.

MGU Store собирает пакет на головном устройстве из исходников ветки. Для плавной анимации используется `mgu-render`, когда этот компонент установлен. [Формат сборки MGU Store](https://github.com/robertnisipeanu/mgu-store/blob/main/docs/PUBLISHING.md#3-repo-tree)

## Салонная подсветка

На стоянке, при включённой подсветке, сохраните штатный цветовой профиль для SPIN. Профиль WIN можно добавить отдельно. Названия и состав профилей зависят от автомобиля.

1. В меню BMW **CAR → Settings → Interior lighting → Colour** выберите синий. В **ATOM → Settings → Cabin lighting** выберите **Save current as SPIN**.
2. Выберите в меню BMW бронзовый или другой тёплый цвет. В ATOM выберите **Save current as WIN**.
3. Верните любимый цвет в меню BMW. Проверьте, что в ATOM выбран **Sync with SPIN / WIN**. При сохранении профиля SPIN этот режим включается автоматически.

ATOM переключает весь штатный цветовой профиль на время спина и на WIN, затем возвращает исходный. Яркость не меняется. Последовательность по дверям и приборной панели потребовала бы управления каждой зоной. Игра остаётся доступной на стоянке, даже если на этой прошивке управление цветовым профилем недоступно. На G30 проверка подсветки в автомобиле ещё не проводилась. [Меню подсветки BMW](https://faq.bmwusa.com/s/article/Vehicle-Interior-equipment-Interior-lighting-Ambient-light-Change-color-Xa9cR?language=en_US)

Сообщение **SPIN colour saved** подтверждает чтение выбранного профиля. При нажатии SPIN ATOM сообщает, если цвет уже совпадает, запись недоступна, команда не выполнилась или BMW не подтвердил смену профиля.

## Происхождение

ATOM основан на Lucky Sevens из [BMW Community Games](https://github.com/aurelmarius/bmw-games). Среда для сборки и запуска взята из [iDrive 7 custom apps](https://github.com/cauliflowermossgrape/idrive7-apps) на условиях [MIT](kit/LICENSE). SDK BMW предоставляет установленный MGU Store в момент сборки.

Формат штатного цветового профиля использован из [Ambient config](https://github.com/cauliflowermossgrape/idrive7-apps/blob/0a06fd85908dbe6139d96ba1b423d171d119ce77/apps/ambient_config/ambient.js).
