// Coba aplikasi di komputer sendiri dengan data contoh:  npm run coba
// Database sementara dibuat baru setiap kali dijalankan dan hilang saat ditutup (Ctrl+C). Kunci dan alamat dari .env.local TIDAK dipakai,
// jadi data asli tidak tersentuh, email tidak terkirim (isinya tampil di jendela ini), dan AI Counselor menjawab tanpa layanan AI.
import { spawn, execSync } from "node:child_process";
import { createServer } from "node:net";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const akar = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), node = process.execPath;
process.chdir(akar);
const bin = (...p) => path.join(akar, "node_modules", ...p);
const PORT = Number(process.env.PORT) || 3100, URL_APP = `http://localhost:${PORT}`;
if (!existsSync(bin("next"))) { console.error("Jalankan dulu: npm install"); process.exit(1); }
const bebas = await new Promise((r) => { const s = createServer(); s.once("error", () => r(false)); s.listen(PORT, () => s.close(() => r(true))); });
if (!bebas) { console.error(`Port ${PORT} sedang dipakai. Mungkin aplikasinya sudah terbuka di ${URL_APP}. Tutup dulu yang lama, lalu coba lagi.`); process.exit(1); }

console.log("1/4 Menyiapkan database sementara (pertama kali perlu mengunduh MongoDB)...");
const { MongoMemoryServer } = await import("mongodb-memory-server");
const mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 120_000 } });

// Next tidak menimpa variabel yang sudah ada dengan isi .env.local, termasuk yang kosong.
const kosong = ["ANTHROPIC_API_KEY", "MAIL_USER", "MAIL_APP_PASSWORD", "MAIL_HOST", "MAIL_FROM", "TURNSTILE_SITE_KEY", "TURNSTILE_SECRET_KEY", "BACKUP_DIR", "ENABLE_INPROCESS_CRON", "INTERNAL_URL", "AUDIO_CACHE_DIR", "NEXT_DIST_DIR"];
const env = { ...process.env, ...Object.fromEntries(kosong.map((k) => [k, ""])), MONGODB_URI: mongo.getUri("coba"), APP_URL: URL_APP, JWT_SECRET: randomBytes(32).toString("hex"), FIELD_ENCRYPTION_KEY: randomBytes(32).toString("base64"), CRON_SECRET: randomBytes(16).toString("hex"), ADMIN_EMAILS: "admin@status.local", CAPTCHA_TEST_MODE: "1", NEXT_TELEMETRY_DISABLED: "1" };
delete env.NODE_ENV;
const keluar = async (kode) => { await mongo.stop().catch(() => {}); process.exit(kode); };
// Bukan spawnSync: selama proses ini terblokir, keluaran MongoDB tidak terbaca dan databasenya ikut berhenti.
const jalan = async (args, nama) => { const kode = await new Promise((r) => spawn(node, args, { env, stdio: "inherit" }).on("exit", (k) => r(k ?? 1)).on("error", () => r(1))); if (kode !== 0) { console.error(`${nama} gagal.`); await keluar(1); } };

console.log("2/4 Mengisi akun dan tes contoh...");
await jalan([bin("tsx", "dist", "cli.mjs"), "scripts/seed-status.ts"], "Pengisian data contoh");

const cap = () => { try { const g = (c) => execSync(c, { stdio: ["ignore", "pipe", "ignore"] }).toString(); return g("git rev-parse HEAD") + g("git diff HEAD --stat -- ."); } catch { return ""; } }; // tanpa git: selalu bangun ulang
const versi = cap();
const tanda = path.join(akar, ".next", "coba-versi"), next = bin("next", "dist", "bin", "next");
if (versi && existsSync(tanda) && readFileSync(tanda, "utf8") === versi) console.log("3/4 Aplikasi sudah siap dari sebelumnya.");
else { console.log("3/4 Membangun aplikasi, sekitar beberapa menit..."); await jalan([next, "build"], "Pembangunan aplikasi"); const baru = cap(); if (baru) writeFileSync(tanda, baru); }

console.log("4/4 Menyalakan aplikasi...");
const app = spawn(node, [next, "start", "-p", String(PORT)], { env, stdio: "inherit" });
app.on("exit", (k) => void keluar(k ?? 0));
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => app.kill());
for (let i = 0; i < 60; i++) { try { if ((await fetch(`${URL_APP}/sign-in`)).ok) break; } catch { /* belum siap */ } await new Promise((r) => setTimeout(r, 1000)); }
console.log(`
============================================================
 Siap. Buka ${URL_APP}/sign-in
 Kata sandi semua akun : contoh-1234
 Pemeriksaan keamanan  : ketik TEST1
 baru@status.local       akun baru
 siap@status.local       tes awal bisa dikerjakan
 belajar@status.local    sedang latihan
 tercapai@status.local   boleh minta tes resmi
 resmi@status.local      sudah punya sertifikat
 Daftar sendiri          kode institusi STATUS
 Admin                   ${URL_APP}/admin/login, admin@status.local
 Tutup dengan Ctrl+C. Data contoh dimulai dari awal lagi.
============================================================`);
if (process.env.BUKA !== "0") { const [c, a] = process.platform === "win32" ? ["cmd", ["/c", "start", "", `${URL_APP}/sign-in`]] : [process.platform === "darwin" ? "open" : "xdg-open", [`${URL_APP}/sign-in`]]; spawn(c, a, { stdio: "ignore", detached: true }).on("error", () => {}).unref(); }
