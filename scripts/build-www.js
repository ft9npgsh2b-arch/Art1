/*
  build-www.js — собирает папку www для Capacitor: копирует туда файлы сайта.
  Capacitor берёт сайт именно из www и упаковывает его в приложение iOS/Android.
  Запуск: npm run build
*/
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const out = path.join(root, 'www');
const items = ['index.html', 'manifest.json', 'sw.js', 'css', 'js', 'icons'];

fs.rmSync(out, { recursive: true, force: true });       // очищаем старую сборку
fs.mkdirSync(out);
for (const item of items) {
  fs.cpSync(path.join(root, item), path.join(out, item), { recursive: true });
}
console.log('Готово: сайт скопирован в www/');
