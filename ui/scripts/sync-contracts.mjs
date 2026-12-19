/**
 * Menyalin kontrak API (enum, aturan validasi, tipe response) dari proyek api/
 * ke ui/src/contracts supaya kedua proyek selalu memakai bentuk data yang sama.
 *
 * Jalankan setiap kali file di api/src/contracts berubah:  npm run sync:contracts
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const from = path.resolve(here, "../../api/src/contracts");
const to = path.resolve(here, "../src/contracts");

if (!fs.existsSync(from)) {
  console.error(`Folder kontrak tidak ditemukan: ${from}`);
  console.error("Pastikan folder api/ dan ui/ bersebelahan.");
  process.exit(1);
}

fs.rmSync(to, { recursive: true, force: true });
fs.cpSync(from, to, { recursive: true });
console.log(`Kontrak disalin: ${from}\n              -> ${to}`);
