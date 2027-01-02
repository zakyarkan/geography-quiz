# vendor/three.js

Bundel Three.js 0.188.0 (lisensi MIT, lihat `three.LICENSE`) yang hanya berisi kelas yang dipakai `globe.js`. Hasilnya sudah ikut di-commit, jadi situs ini tidak butuh langkah build. Perintah di bawah hanya perlu kalau mau memperbarui Three.js.

```sh
npm i three@0.188.0 esbuild@0.28.2
echo 'export { WebGLRenderer, Scene, OrthographicCamera, Mesh, MeshBasicMaterial, SphereGeometry, CanvasTexture, SRGBColorSpace, RepeatWrapping } from "three";' > entry.js
npx esbuild entry.js --bundle --minify --format=esm --target=es2020 --legal-comments=inline --outfile=vendor/three.js
```

# vendor/firebase.js

Bundel Firebase JS SDK 13.5.1 (lisensi Apache 2.0, lihat `firebase.LICENSE`) yang hanya berisi fungsi Auth dan Firestore untuk `sinkron.js`. Hanya dimuat saat Settings dibuka atau pemain sudah masuk. Perintah di bawah hanya perlu kalau mau memperbaruinya.

```sh
npm i firebase@13.5.1 esbuild
cat > entry.js <<'EOF'
export { initializeApp, deleteApp } from "firebase/app";
export { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, browserPopupRedirectResolver, GoogleAuthProvider, signInWithPopup, signInWithCredential, connectAuthEmulator, onAuthStateChanged, signOut } from "firebase/auth";
export { getFirestore, connectFirestoreEmulator, collection, doc, setDoc, onSnapshot, terminate } from "firebase/firestore";
EOF
npx esbuild entry.js --bundle --minify --format=esm --target=es2020 --outfile=vendor/firebase.js
```
