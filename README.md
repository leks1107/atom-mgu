# ATOM для iDrive 7

Игра на виртуальные кредиты, с пятью барабанами и десятью линиями. Кнопка **SPIN** работает с сенсорного экрана и контроллера iDrive. Для начала игры автомобиль должен стоять, а головное устройство должно получать показание скорости.

## Установка в MGU Store

1. Откройте **Settings → Add source**.
2. Введите `leks1107/atom-mgu` и выберите ветку **main**.
3. Откройте **ATOM** и нажмите **Install**.

MGU Store собирает пакет на головном устройстве из исходников ветки. Для плавной анимации используется `mgu-render`, когда этот компонент установлен. Салонная подсветка синхронизируется со спином в версии для IDEmu. В этом пакете для BMW управление штатными световыми полосами отсутствует. [Формат сборки MGU Store](https://github.com/robertnisipeanu/mgu-store/blob/main/docs/PUBLISHING.md#3-repo-tree)

## Происхождение

ATOM основан на Lucky Sevens из [BMW Community Games](https://github.com/aurelmarius/bmw-games). Среда для сборки и запуска взята из [iDrive 7 custom apps](https://github.com/cauliflowermossgrape/idrive7-apps) на условиях [MIT](kit/LICENSE). SDK BMW предоставляет установленный MGU Store в момент сборки.
