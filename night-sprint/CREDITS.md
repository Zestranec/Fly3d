# Материалы Apex Sprint

## Porsche, BMW и Ferrari

Три модели, колёса и их адаптации в `src/club-data.js` доступны по [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Это работы авторов 3D-моделей. Производители автомобилей в проекте не участвуют.

| В гараже | Автор и оригинал | Файл для конвертации |
|---|---|---|
| Porsche 911 GT3 (992) | kevin (ケビン), [Porsche 911 GT3 2022](https://sketchfab.com/3d-models/porsche-911-gt3-2022-39df8be273464c6980171f5758bfde97) | [Вариант, подготовленный Terra-Alchemy в Blender](https://github.com/Terra-Alchemy/luxury-garage/blob/ca087411cc2679de9da46cbd4b6557c5cbe69af1/public/cars/gt3-992.glb) → `p992.glb` |
| BMW M4 GT3 | toddeppe, [BMW M4 GT3](https://sketchfab.com/3d-models/bmw-m4-gt3-cbf6fd3ea47f41b3aad3f385ee0ee853) | [Оптимизированный кузов от flberger1987](https://github.com/flberger1987/hybridx-gt/blob/8743c790b5496780ef4ad8946c570ed7a55ea121/assets/car/body-bmw.glb) → `bmwBody.glb` |
| Колёса BMW и Porsche | toddeppe, [Race Car 01](https://sketchfab.com/3d-models/race-car-01-7243b4952d4341ff96d2c5a9ff431238) и BMW M4 GT3 | [Подготовленные flberger1987 колёса](https://github.com/flberger1987/hybridx-gt/blob/8743c790b5496780ef4ad8946c570ed7a55ea121/assets/car/wheel.glb) → `wheel.glb` |
| Ferrari 488 Pista Widebody | Dev365TH (gg7747boyz), [Ferrari 488 Pista Widebody](https://sketchfab.com/3d-models/ferrari-488-pista-widebody-16c28f5b3ed24991ac3d1208f4a8bc1f) | [Экспорт Sketchfab](https://github.com/AuraK-7/wild-racing-models/blob/6c6a4875004713fe23f3a5ae1bc6c6c075214be3/models/Ferrari/ferrari_488_pista_widebody.glb) → `F488.glb` |

У всех трёх кузовов изменены масштаб и плотность сетки, разбивка по деталям, локальное затенение, материалы, оптика, окраска, номера и посадка гонщика. У Porsche заменены решётки, у BMW отделены воздухозаборники, у 488 добавлены каркас и съёмное антикрыло. Модель Ferrari изображает модификацию 488 Pista с широким кузовом. Гоночное оснащение в этой игре стилизовано автором адаптации.

Для пересборки положите эти четыре файла в отдельную папку, установите туда зависимости конвертера и выполните из корня проекта

```sh
npm install --prefix /путь/к/папке --ignore-scripts @gltf-transform/core@4.2.1 @gltf-transform/extensions@4.2.1 meshoptimizer@0.25.0 draco3dgltf@1.5.7
node night-sprint/tools/club.mjs /путь/к/папке
```

Для самой игры установка этих пакетов не нужна.

## Кузова S8, XR, LMP и GT3

Автор — [vinish.dev](https://vinish.dev/free-3d-models/). Модели из коллекций [Premium Modern Supercars](https://vinish.dev/free-3d-models/premium-modern-supercars) и [Premium Track Racers](https://vinish.dev/free-3d-models/premium-track-racers), их текстуры и адаптации в `src/gt-data.js` распространяются на условиях [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Обозначения в гараже придуманы для игры.

| В гараже | Оригинал в формате GLB |
|---|---|
| S8 | [Slate Shark Supercar](https://vinish-characters.pages.dev/premium-modern-supercars/slate-shark-supercar.glb) |
| XR | [Sharp Yellow Wedge](https://vinish-characters.pages.dev/premium-modern-supercars/sharp-yellow-wedge.glb) |
| LMP | [Black Night Racer](https://vinish-characters.pages.dev/premium-track-racers/black-night-racer.glb) |
| GT3 | [Orange Track Special](https://vinish-characters.pages.dev/premium-modern-supercars/orange-track-special.glb) |

В основной сцене каждой модели изменены масштаб и группировка деталей. Сохранены исходная UV-развёртка и текстуры, запечено локальное затенение вершин. Исключены вспомогательные сетки и исходные анимации. Игра задаёт материалы, движение колёс и суппортов, посадку пилота, ливреи, светотехнику, спойлеры и таблички. Для пересборки поместите четыре GLB в один каталог и запустите `node night-sprint/tools/gt.mjs /путь/к/каталогу`.

## Панорамы освещения

[Studio Small 09](https://polyhaven.com/a/studio_small_09) для гаража и [Spruit Sunrise](https://polyhaven.com/a/spruit_sunrise) для трассы предоставлены Poly Haven по [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Для пересборки скачайте [студию](https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/studio_small_09_1k.hdr) и [восход](https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/spruit_sunrise_1k.hdr) как `studio_small_09.hdr` и `spruit_sunrise.hdr`. Команда `node night-sprint/tools/lightmaps.mjs /путь/к/каталогу` упакует их в `src/light-data.js`.

## Кузова V12, RS и LM

Автор трёх моделей — [vinish.dev](https://vinish.dev/free-3d-models/). Оригиналы из [каталога спортивных машин](https://vinish.dev/free-3d-models/sports-cars) и адаптированная геометрия в `src/coupes-data.js` доступны на условиях [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

| В гараже | Оригинал в формате GLB |
|---|---|
| V12 | [V12 Grand Coupe](https://vinish-models.pages.dev/sports-cars/v12-grand-coupe.glb) |
| RS | [Widebody Drift Coupe](https://vinish-models.pages.dev/sports-cars/widebody-drift-coupe.glb) |
| LM | [Hypercar](https://vinish-models.pages.dev/sports-cars/hypercar.glb) |

Для спринта изменены масштаб, ориентация и ширина колеи. Координаты и нормали упакованы. Заводские номера убраны. Колёса размещаются на подвижных ступицах, штатное антикрыло RS отделено от кузова. Материалы, цветовые схемы, разметка ливрей, номера, надписи на шинах и стекле, накладки на пороги, передние сплиттеры и антикрылья V12 и LM подготовлены для игры.

Чтобы повторить преобразование, положите три исходных файла с сохранением имён в один каталог и укажите его из корня проекта.

```sh
node night-sprint/tools/coupes.mjs /path/to/sports-cars
```

## Кузов GTX

За основу взята геометрия [Car Concept](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept), автор Eric Chadwick, Darmstadt Graphics Group GmbH, 2024. Лицензия на эту геометрию — [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Условия исходной модели](https://github.com/KhronosGroup/glTF-Sample-Assets/blob/main/Models/CarConcept/LICENSE.md) исключают логотипы и связанные товарные знаки. Базовая модель [Concept Car 004](https://sketchfab.com/3d-models/free-concept-car-004-public-domain-cc0-4cba124633eb494eadc3bb0c4660ad7e) создана Unity Fan и опубликована под CC0. Eric Chadwick подготовил оптимизированную версию для glTF.

В Apex Sprint сохранены только выбранные сетки. Изменены масштаб и ориентация, удалены исходные изображения, логотипы, эмблема, табличка, дворники и три копии колеса. Координаты и нормали упакованы. Код игры создаёт материалы, ливреи, номера, антикрыло и диффузор, ставит колёса на четыре ступицы и управляет ими. Адаптированная геометрия в src/concept-data.js распространяется на условиях CC BY 4.0. Модель предоставляется без гарантий.

Для воспроизведения конвертации скачайте [исходный GLB](https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/CarConcept/glTF-Binary/CarConcept.glb) и выполните из корня проекта следующую команду.

```sh
node night-sprint/tools/concept.mjs /path/to/CarConcept.glb
```

Конвертация нужна только для обновления геометрии. При игре сеть не используется.

## Гонщики

Геометрия и базовые текстуры [Mint](https://mint.gg/free-3d-models/collection/racing) доступны на условиях [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

| Модель | Файл GLB |
|---|---|
| [Руки скрещены](https://mint.gg/free-3d-models/formula-racing-driver) | formula-racing-driver.glb |
| [Свободная стойка](https://mint.gg/free-3d-models/motorcycle-racer-character) | motorcycle-racer-character.glb |
| [Шлем в руке](https://mint.gg/free-3d-models/race-car-driver-character) | race-car-driver-character.glb |
| [Шлем](https://mint.gg/free-3d-models/black-motorcycle-helmet) | black-motorcycle-helmet.glb |
| [Лицо Грома](https://mint.gg/free-3d-models/middle-eastern-man-head) | middle-eastern-man-head.glb |
| [Лицо Кометы](https://mint.gg/free-3d-models/european-man-head) | european-man-head.glb |
| [Лицо Молнии](https://mint.gg/free-3d-models/african-man-head) | african-man-head.glb |

Для игры изменены масштаб и посадка, отделены головы и шлемы, адаптированы воротники, материалы и анимация. Личные номера, имена и рисунки костюмов и шлемов игра наносит на модели при примерке. Геометрия и выбранные текстуры упакованы в `src/pilots-data.js`. Для пересборки скачайте семь оригиналов в один каталог с указанными именами и выполните команду из корня проекта.

```sh
node night-sprint/tools/pilots.mjs /path/to/mint
```

## Лес и обочины

Пять моделей [Poly Haven](https://polyhaven.com/models/nature) доступны под [CC0 1.0](https://polyhaven.com/license).

| Модель | Авторы | Имя файла без суффикса |
|---|---|---|
| [Fir Sapling](https://polyhaven.com/a/fir_sapling) | Rob Tuytel, фото · Rico Cilliers, моделирование | fir_sapling |
| [Pine Sapling Small](https://polyhaven.com/a/pine_sapling_small) | Rob Tuytel, фото · Rico Cilliers, моделирование | pine_sapling_small |
| [Tree Small 02](https://polyhaven.com/a/tree_small_02) | Rico Cilliers | tree_small_02 |
| [Shrub 02](https://polyhaven.com/a/shrub_02) | Rico Cilliers | shrub_02 |
| [Shrub 03](https://polyhaven.com/a/shrub_03) | Rico Cilliers | shrub_03 |

Для игры упрощены стволы и ветви, изменены пропорции хвойных и собраны кроны по расположению веток и листьев исходных моделей. Текстуры отдельных веточек и травинки созданы для игры программно. Упакованная геометрия находится в `src/vegetation-data.js`.

Для повторной конвертации нужны glTF в размере 1K, соответствующие файлы BIN и пакет meshoptimizer 0.24.0. Сложите файлы с суффиксами `_1k.gltf` и `.bin` в одну папку и выполните команду из корня проекта. Путь к модулю meshoptimizer можно указать в MESHOPT_MODULE. Для запуска игры конвертер и оригиналы не нужны.

```sh
node night-sprint/tools/vegetation.mjs /path/to/trees
```

## Покрытия трассы

Фотоматериалы [Poly Haven](https://polyhaven.com/) распространяются по [CC0 1.0](https://polyhaven.com/license). В каталоге `textures/` лежат оригинальные JPEG размером 1024 × 1024. Для каждого материала используются карта цвета в sRGB и карта нормалей OpenGL в линейном пространстве.

| Материал | Авторы | Цвет | Нормали |
|---|---|---|---|
| [Asphalt 04](https://polyhaven.com/a/asphalt_04) | Sergej Majboroda, фото · Jenelle van Heerden, обработка | [diff](textures/asphalt_04_diff_1k.jpg) | [nor_gl](textures/asphalt_04_nor_gl_1k.jpg) |
| [Leafy Grass](https://polyhaven.com/a/leafy_grass) | Charlotte Baglioni | [diff](textures/leafy_grass_diff_1k.jpg) | [nor_gl](textures/leafy_grass_nor_gl_1k.jpg) |

Шейдер смешивает два масштаба, поворачивает плитки и меняет оттенок и силу рельефа с учётом погоды. В автономном HTML те же четыре файла встроены в страницу.

## Остальные ресурсы

- Геометрия трассы, небо, графика интерфейса и звуковые эффекты созданы для спринта. Трасса представляет собой укороченную авторскую интерпретацию Северной петли Нюрбургринга.
- Three.js r170 и BufferGeometryUtils — [MIT](../vendor/THREE_LICENSE).
- Exo 2 — [SIL OFL 1.1](fonts/exo-2-OFL.txt).
- Golos Text — [SIL OFL 1.1](fonts/golos-text-OFL.txt).
