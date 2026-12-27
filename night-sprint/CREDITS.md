# Материалы Night Oval

## Кузов GTX

За основу взята геометрия [Car Concept](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept), автор Eric Chadwick, Darmstadt Graphics Group GmbH, 2024. Лицензия на эту геометрию — [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Условия исходной модели](https://github.com/KhronosGroup/glTF-Sample-Assets/blob/main/Models/CarConcept/LICENSE.md) исключают логотипы и связанные товарные знаки. Базовая модель [Concept Car 004](https://sketchfab.com/3d-models/free-concept-car-004-public-domain-cc0-4cba124633eb494eadc3bb0c4660ad7e) создана Unity Fan и опубликована под CC0. Eric Chadwick подготовил оптимизированную версию для glTF.

В Night Oval сохранены только выбранные сетки. Изменены масштаб и ориентация, удалены исходные изображения, логотипы, эмблема, табличка, дворники и три копии колеса. Координаты и нормали упакованы. Код игры создаёт материалы, ливреи, номера, антикрыло и диффузор, ставит колёса на четыре ступицы и управляет ими. Адаптированная геометрия в src/concept-data.js распространяется на условиях CC BY 4.0. Модель предоставляется без гарантий.

Для воспроизведения конвертации скачайте [исходный GLB](https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/CarConcept/glTF-Binary/CarConcept.glb) и выполните из корня проекта следующую команду.

```sh
node night-sprint/tools/concept.mjs /path/to/CarConcept.glb
```

Конвертация нужна только для обновления геометрии. При игре сеть не используется.

## Остальные ресурсы

- V12, RS и LM, окружение, модели пилотов, графика интерфейса и звуковые эффекты созданы для спринта. Трасса представляет собой укороченную авторскую интерпретацию Северной петли Нюрбургринга.
- Three.js r170 и BufferGeometryUtils — [MIT](../vendor/THREE_LICENSE).
- Exo 2 — [SIL OFL 1.1](fonts/exo-2-OFL.txt).
- Golos Text — [SIL OFL 1.1](fonts/golos-text-OFL.txt).
