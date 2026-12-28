# Как сделаны Тощий и Стоящий

Основа: тело MakeHuman из репозитория `makehumancommunity/mpfb2`, папка `src/mpfb/data` (CC0). Нужны `numpy scipy scikit-image opencv-python open3d xatlas bpy` и node с пакетом `meshoptimizer`. Пути в скриптах: `/tmp/mon/w` для работы, `/tmp/mon/mpfb2` для основы, поменяй под себя.

```
gcc -O3 -march=native -ffast-math -shared -fPIC -fopenmp sdf.c -o libsdf.so -lm
gcc -O3 -march=native -ffast-math -shared -fPIC -fopenmp bakec.c -o libbake.so -lm

# Тощий: скульпт по костям, лёгкая сетка, запекание, скелет и движения
python3 monster.py && python3 low.py && python3 bakem.py 2048 && python3 mexp.py monster.glb

# Стоящий: ткань в Blender, запекание, скелет и движения
python3 cloth.py && python3 gbake.py 2048 && python3 gexp.py ghost.glb
```

- `skull.py`, `monster.py`: анатомия. Рёбра, лопатки, позвонки, сухожилия и суставы стоят по точкам настоящего скелета, кожа натянута сверху.
- `mrig.py`, `grig.py`: движения, каждое одной функцией от времени.
- `page/index.html`: страница, где обоих можно крутить и проверить. Рядом с ней должны лежать модели, `creatures.js` и текстуры стены и пола из `public/assets/zone/tex`.
