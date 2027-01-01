# vendor/three.js

Bundel Three.js 0.188.0 (lisensi MIT, lihat `three.LICENSE`) yang hanya berisi kelas yang dipakai `globe.js`. Hasilnya sudah ikut di-commit, jadi situs ini tidak butuh langkah build. Perintah di bawah hanya perlu kalau mau memperbarui Three.js.

```sh
npm i three@0.188.0 esbuild@0.28.2
echo 'export { WebGLRenderer, Scene, OrthographicCamera, Mesh, MeshBasicMaterial, SphereGeometry, CanvasTexture, SRGBColorSpace, RepeatWrapping } from "three";' > entry.js
npx esbuild entry.js --bundle --minify --format=esm --target=es2020 --legal-comments=inline --outfile=vendor/three.js
```
