// Copia a public/ocr el lector de texto (tesseract) para servirlo desde el propio app: la politica de seguridad no permite bajarlo de fuera.
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const carpeta = (paquete, desde = require) => dirname(desde.resolve(`${paquete}/package.json`));
const tesseract = carpeta("tesseract.js");
const core = carpeta("tesseract.js-core", createRequire(join(tesseract, "package.json")));
const italiano = carpeta("@tesseract.js-data/ita");

mkdirSync("public/ocr", { recursive: true });
for (const [origen, nombre] of [
  [join(tesseract, "dist/worker.min.js"), "worker.min.js"],
  [join(core, "tesseract-core-lstm.wasm.js"), "tesseract-core-lstm.wasm.js"],
  [join(core, "tesseract-core-simd-lstm.wasm.js"), "tesseract-core-simd-lstm.wasm.js"],
  [join(italiano, "4.0.0_best_int/ita.traineddata.gz"), "ita.traineddata.gz"],
]) {
  copyFileSync(origen, join("public/ocr", nombre));
}
