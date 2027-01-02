"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/client";
import { PESAN } from "@/lib/pesan";
import { roleHome } from "@/lib/role-home";
import { Captcha, type CaptchaValue } from "@/components/Captcha";
import { JedaGerak } from "@/components/tiga/Tiga";
import { Field, Judul, Mountain, PasswordField, Salah } from "./ui";

// L-01 Masuk, L-02 Buat akun, L-03 Atur ulang kata sandi (buku handoff 5.1-5.3). Masuk admin tetap di components/OtpAuth.

type Masukan = { role: string; needsConsent: boolean };
type ApiError = Error & { status?: number; data?: { code?: string; error?: string } };
const homeOf = (d: Masukan) => (d.needsConsent ? "/consent" : roleHome(d.role));
const safeNext = (n: string | null) => (n && n.startsWith("/") && !n.startsWith("//") && !n.includes("\\") ? n : null);
export const emailBenar = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim());
const ULANG = 60;

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div lang="id" className="flex min-h-dvh flex-col bg-white lg:flex-row">
      <aside className="relative shrink-0 on-dark panggung-hero overflow-hidden text-white lg:w-1/2">
        <Mountain className="absolute inset-x-0 bottom-0 hidden h-[68%] w-full lg:block" />
        <div className="relative flex flex-col gap-3 px-5 pt-5 sm:px-9 lg:gap-9 lg:py-9">
          <Link href="/" className="self-start text-lg font-bold">English Inspira AI</Link>
          <p className="max-w-[24ch] font-display text-[22px] font-bold leading-[1.25] lg:max-w-[16ch] lg:text-[40px] lg:leading-[1.2]">Setiap langkah mendekatkan Anda ke target.</p>
        </div>
        <Mountain className="-mt-2 h-[190px] w-full lg:hidden" />
        <JedaGerak teks={["Jeda animasi", "Putar animasi"]} className="!absolute right-2 top-2 z-10 text-white hover:bg-white/15 lg:bottom-3 lg:left-5 lg:right-auto lg:top-auto" />
      </aside>
      <main className="flex flex-1 items-start justify-center px-5 py-8 sm:px-9 lg:items-center lg:py-10"><div className="ei-masuk flex w-full max-w-[440px] flex-col gap-5">{children}</div></main>
    </div>
  );
}

function useHitung() {
  const [n, setN] = useState(0);
  useEffect(() => { if (n <= 0) return; const t = setTimeout(() => setN((x) => x - 1), 1000); return () => clearTimeout(t); }, [n]);
  return [n, setN] as const;
}

/** Enam kotak angka di atas satu isian, sehingga tempel dan isi otomatis dari SMS/email tetap bekerja. */
function Kode({ value, onChange, inputRef, error }: { value: string; onChange: (v: string) => void; inputRef: React.RefObject<HTMLInputElement>; error?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="kode" className="ei-label">Kode 6 angka</label>
      <div className="relative rounded-[14px] focus-within:outline focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-ei-blue">
        <div className="grid grid-cols-6 gap-2" aria-hidden>{Array.from({ length: 6 }, (_, i) => <span key={i} className={`ei-num flex h-14 items-center justify-center rounded-[14px] border bg-white text-2xl font-bold text-ei-navy ${error ? "border-2 border-ei-danger" : i === value.length ? "border-2 border-ei-blue" : "border-ei-input"}`}>{value[i] ?? ""}</span>)}</div>
        <input id="kode" ref={inputRef} inputMode="numeric" autoComplete="one-time-code" maxLength={6} aria-invalid={!!error || undefined} aria-describedby={error ? "kode-n" : undefined} className="absolute inset-0 h-full w-full cursor-text opacity-0" value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))} />
      </div>
      {error && <p id="kode-n" role="alert" className="ei-err">{error}</p>}
    </div>
  );
}

// ---------- L-01 Masuk ----------
function Masuk() {
  const sp = useSearchParams();
  const next = safeNext(sp.get("next"));
  const invite = sp.get("invite") ?? sp.get("token") ?? "";
  const [step, setStep] = useState<"form" | "kode" | "kunci">("form");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [captcha, setCaptcha] = useState<CaptchaValue>(null);
  const [reload, setReload] = useState(0);
  const [kode, setKode] = useState("");
  const [err, setErr] = useState("");
  const [errEmail, setErrEmail] = useState("");
  const [errKode, setErrKode] = useState("");
  const [busy, setBusy] = useState(false);
  const [sisa, setSisa] = useHitung();
  const rEmail = useRef<HTMLInputElement>(null), rKode = useRef<HTMLInputElement>(null);
  // Email dibawa lewat sessionStorage dari halaman lain, bukan lewat alamat, supaya tidak tercatat di riwayat dan log.
  useEffect(() => { try { const e = sessionStorage.getItem("ei-email"); if (e) { setEmail(e); sessionStorage.removeItem("ei-email"); } } catch { /* abaikan */ } }, []);
  if (invite) return <Undangan token={invite} />;

  const go = (d: Masukan) => { window.location.href = d.needsConsent ? "/consent" : next ?? homeOf(d); };
  const cekEmail = () => { const ok = emailBenar(email); setErrEmail(ok ? "" : PESAN.email); if (!ok) rEmail.current?.focus(); return ok; };

  async function masuk(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    if (!cekEmail()) return;
    if (!password) return setErr("Isi kata sandi Anda, atau minta kode lewat email.");
    if (!captcha) return setErr("Selesaikan dulu pemeriksaan keamanan.");
    setBusy(true);
    try { go(await api<Masukan>("/api/auth/login", { json: { email: email.trim(), password, captcha }, silent: true })); }
    catch (x) { setBusy(false); setReload((n) => n + 1); if ((x as ApiError).data?.code === "locked") { setPassword(""); return setStep("kunci"); } setErr((x as Error).message); }
  }
  async function kirimKode() {
    setErr(""); setErrKode("");
    if (!cekEmail()) return;
    setBusy(true);
    try { await api("/api/auth/request-otp", { json: { email: email.trim() }, silent: true }); setStep("kode"); setKode(""); setSisa(ULANG); setTimeout(() => rKode.current?.focus(), 50); }
    catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }
  async function periksa(code: string) {
    setErrKode(""); setBusy(true);
    try { go(await api<Masukan>("/api/auth/verify-otp", { json: { email: email.trim(), code }, silent: true })); }
    catch (x) { setBusy(false); setKode(""); setErrKode((x as Error).message); setTimeout(() => rKode.current?.focus(), 50); }
  }
  const bawaEmail = () => { try { sessionStorage.setItem("ei-email", email.trim()); } catch { /* abaikan */ } };

  if (step === "kode") return (
    <>
      <Judul t="Cek email Anda" s={<>Kami mengirim kode ke <b className="break-words text-ei-navy">{email.trim()}</b>. Kode berlaku 5 menit.</>} />
      <Kode value={kode} inputRef={rKode} error={errKode} onChange={(v) => { setKode(v); if (v.length === 6 && !busy) void periksa(v); }} />
      {busy && <p role="status" className="ei-small">Memeriksa kode…</p>}
      <p className="ei-small">Kode belum diterima? Cek folder spam.{sisa > 0 ? ` Kirim ulang tersedia dalam ${sisa} detik.` : ""}</p>
      <Salah teks={err} />
      <button type="button" className="ei-btn-line" disabled={sisa > 0 || busy} onClick={kirimKode}>Kirim ulang kode</button>
      <button type="button" className="ei-link self-center" onClick={() => { setStep("form"); setErr(""); setErrKode(""); }}>Ganti email atau pakai kata sandi</button>
    </>
  );
  if (step === "kunci") return (
    <>
      <Judul t="Masuk" s={<b className="break-words font-semibold text-ei-navy">{email.trim()}</b>} />
      <Salah teks="Akun dikunci sementara demi keamanan. Atur ulang kata sandi untuk membukanya." />
      <Link href="/forgot-password" onClick={bawaEmail} className="ei-btn-blue">Atur ulang kata sandi</Link>
      <button type="button" className="ei-link self-center" onClick={() => { setStep("form"); setEmail(""); setErr(""); }}>Pakai akun lain</button>
    </>
  );
  return (
    <>
      <form noValidate onSubmit={masuk} className="flex flex-col gap-5">
        <Judul t="Masuk" s="Lanjutkan tes dan latihan Anda." />
        <Salah teks={err} />
        <Field ref={rEmail} label="Email" type="email" autoComplete="email" placeholder="nama@kampus.ac.id" value={email} error={errEmail} onChange={(e) => { setEmail(e.target.value); if (errEmail) setErrEmail(""); }} onBlur={() => { if (email && !emailBenar(email)) setErrEmail(PESAN.email); }} />
        <PasswordField label="Kata sandi" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} aside={<Link href="/forgot-password" onClick={bawaEmail} className="ei-link font-normal">Lupa kata sandi?</Link>} />
        <Captcha id onChange={setCaptcha} reload={reload} />
        <button className="ei-btn-blue" disabled={busy}>{busy ? "Memeriksa…" : "Masuk"}</button>
        <button type="button" className="ei-btn-line" disabled={busy} onClick={kirimKode}>Kirim kode ke email saja</button>
      </form>
      <details className="group border-t border-ei-border pt-2">
        <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between font-semibold text-ei-navy">Baru pertama kali di sini?<span aria-hidden className="text-ei-blue transition-transform group-open:rotate-180 motion-reduce:transition-none">⌄</span></summary>
        <ul className="flex flex-col gap-3 pb-2 text-base text-ei-navy">
          <li><b>Punya undangan?</b> Buka tautan di email undangan untuk membuat kata sandi.</li>
          <li><b>Punya kode institusi?</b> <Link href="/register" className="font-semibold text-ei-blue underline">Buat akun</Link></li>
          <li><b>Belum punya keduanya?</b> Minta ke kampus, instansi, atau perusahaan Anda. Masih terkendala? <Link href="/support" className="font-semibold text-ei-blue underline">Hubungi admin</Link></li>
        </ul>
      </details>
    </>
  );
}

// ---------- Undangan ----------
function Undangan({ token }: { token: string }) {
  const [info, setInfo] = useState<{ email: string; institution: string | null } | null>(null);
  const [password, setPassword] = useState("");
  const [captcha, setCaptcha] = useState<CaptchaValue>(null);
  const [reload, setReload] = useState(0);
  const [err, setErr] = useState(""), [errP, setErrP] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { api<{ email: string; institution: string | null }>(`/api/auth/invite?token=${encodeURIComponent(token)}`).then(setInfo).catch((x) => setErr((x as Error).message)); }, [token]);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    if (password.length < 8) return setErrP(PESAN.sandi);
    if (!captcha) return setErr("Selesaikan dulu pemeriksaan keamanan.");
    setBusy(true);
    try { window.location.href = homeOf(await api<Masukan>("/api/auth/invite", { json: { token, password, captcha }, silent: true })); }
    catch (x) { setErr((x as Error).message); setBusy(false); setReload((n) => n + 1); }
  }
  if (!info) return <>
    <Judul t={err ? "Undangan tidak berlaku" : "Memeriksa undangan Anda"} s={err || "Tunggu sebentar."} />
    {err && <Link href="/sign-in" className="ei-btn-blue">Ke halaman masuk</Link>}
  </>;
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      <Judul t="Buat kata sandi" s={<>Untuk <b className="break-words text-ei-navy">{info.email}</b>{info.institution ? ` di ${info.institution}` : ""}.</>} />
      <Salah teks={err} />
      <PasswordField label="Kata sandi baru" autoComplete="new-password" value={password} error={errP} hint={password.length >= 8 ? "Sudah memenuhi syarat." : "Minimal 8 karakter."} onChange={(e) => { setPassword(e.target.value); setErrP(""); }} />
      <Captcha id onChange={setCaptcha} reload={reload} />
      <button className="ei-btn-blue" disabled={busy}>{busy ? "Menyimpan…" : "Simpan dan lanjut"}</button>
    </form>
  );
}

// ---------- L-02 Buat akun ----------
function Daftar() {
  const [step, setStep] = useState<1 | 2>(1);
  const [code, setCode] = useState(""), [inst, setInst] = useState("");
  const [f, setF] = useState({ givenName: "", surname: "", email: "", password: "" });
  const [e1, setE1] = useState<Partial<Record<"code" | "givenName" | "email" | "password", string>>>({});
  const [ada, setAda] = useState(false);
  const [captcha, setCaptcha] = useState<CaptchaValue>(null);
  const [reload, setReload] = useState(0);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const r = { code: useRef<HTMLInputElement>(null), givenName: useRef<HTMLInputElement>(null), email: useRef<HTMLInputElement>(null), password: useRef<HTMLInputElement>(null) };
  const periksa = (k: "givenName" | "email" | "password") => (k === "givenName" ? (f.givenName.trim() ? "" : PESAN.namaDepan) : k === "email" ? (emailBenar(f.email) ? "" : PESAN.email) : f.password.length >= 8 ? "" : PESAN.sandi);
  const isi = (k: keyof typeof f) => ({ value: f[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => { setF({ ...f, [k]: e.target.value }); if (k !== "surname" && e1[k]) setE1({ ...e1, [k]: "" }); if (k === "email") setAda(false); } });
  const tinggal = (k: "givenName" | "email" | "password") => () => { if (f[k]) setE1((x) => ({ ...x, [k]: periksa(k) })); };

  async function cekKode(e: React.FormEvent) {
    e.preventDefault();
    if (code.trim().length < 3) { setE1({ code: PESAN.kodeInstitusi }); r.code.current?.focus(); return; }
    setBusy(true);
    try { setInst((await api<{ name: string }>("/api/auth/institution", { json: { code }, silent: true })).name); setE1({}); setStep(2); setTimeout(() => r.givenName.current?.focus(), 50); }
    catch (x) { setE1({ code: (x as Error).message }); r.code.current?.focus(); } finally { setBusy(false); }
  }
  async function buat(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    const salah = { givenName: periksa("givenName"), email: periksa("email"), password: periksa("password") };
    setE1(salah);
    const first = (["givenName", "email", "password"] as const).find((k) => salah[k]);
    if (first) return r[first].current?.focus();
    if (!captcha) return setErr("Selesaikan dulu pemeriksaan keamanan.");
    setBusy(true);
    try { window.location.href = homeOf(await api<Masukan>("/api/auth/register", { json: { ...f, email: f.email.trim(), code, captcha }, silent: true })); }
    catch (x) {
      setBusy(false); setReload((n) => n + 1);
      if (/already has an account/i.test((x as ApiError).data?.error ?? "")) { setAda(true); r.email.current?.focus(); return; }
      setErr((x as Error).message);
    }
  }
  const masukLink = <p className="text-center text-base text-ei-navy">Sudah punya akun? <Link href="/sign-in" className="ei-link">Masuk</Link></p>;
  if (step === 1) return (
    <form noValidate onSubmit={cekKode} className="flex flex-col gap-5">
      <Judul t="Buat akun" s="Langkah 1 dari 2. Masukkan kode dari kampus, instansi, atau perusahaan Anda." />
      <Field ref={r.code} label="Kode institusi" autoCapitalize="characters" autoComplete="off" placeholder="Contoh: CONTOH26" className="uppercase placeholder:normal-case" value={code} error={e1.code} onChange={(e) => { setCode(e.target.value); setE1({}); }} />
      <button className="ei-btn-blue" disabled={busy}>{busy ? "Memeriksa…" : "Lanjut"}</button>
      {masukLink}
    </form>
  );
  return (
    <form noValidate onSubmit={buat} className="flex flex-col gap-5">
      <Judul t="Tentang Anda" s="Langkah 2 dari 2." />
      <div className="flex flex-wrap items-center justify-between gap-x-3 rounded-2xl bg-ei-pale px-4 py-1.5"><span className="font-semibold text-ei-navy">{inst} <span aria-hidden>✓</span></span><button type="button" className="ei-link" onClick={() => setStep(1)}>Ganti kode</button></div>
      <Salah teks={err} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field ref={r.givenName} label="Nama depan" autoComplete="given-name" error={e1.givenName} hint="Sesuai KTP atau paspor." onBlur={tinggal("givenName")} {...isi("givenName")} />
        <Field label={<>Nama belakang <span className="font-normal text-ei-muted">(opsional)</span></>} autoComplete="family-name" {...isi("surname")} />
      </div>
      <div className="flex flex-col gap-1">
        <Field ref={r.email} label="Email" type="email" autoComplete="email" placeholder="nama@kampus.ac.id" error={ada ? "Email ini sudah punya akun." : e1.email} hint="Periksa ejaannya. Pengingat dan tautan kata sandi dikirim ke sini." onBlur={tinggal("email")} {...isi("email")} />
        {ada && <Link href="/sign-in" onClick={() => { try { sessionStorage.setItem("ei-email", f.email.trim()); } catch { /* abaikan */ } }} className="ei-link self-start">Masuk dengan email ini</Link>}
      </div>
      <PasswordField ref={r.password} label="Kata sandi" autoComplete="new-password" error={e1.password} hint={f.password.length >= 8 ? "Sudah memenuhi syarat." : "Minimal 8 karakter."} onBlur={tinggal("password")} {...isi("password")} />
      <Captcha id onChange={setCaptcha} reload={reload} />
      <button className="ei-btn-blue" disabled={busy}>{busy ? "Membuat akun…" : "Buat akun"}</button>
      {masukLink}
    </form>
  );
}

// ---------- L-03 Atur ulang ----------
function Lupa() {
  const [email, setEmail] = useState("");
  const [captcha, setCaptcha] = useState<CaptchaValue>(null);
  const [reload, setReload] = useState(0);
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState(""), [errE, setErrE] = useState("");
  const [busy, setBusy] = useState(false);
  const [sisa, setSisa] = useHitung();
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { try { const e = sessionStorage.getItem("ei-email"); if (e) setEmail(e); } catch { /* abaikan */ } }, []);
  const kirim = useCallback(async (e?: React.FormEvent) => {
    e?.preventDefault(); setErr("");
    if (!emailBenar(email)) { setErrE(PESAN.email); ref.current?.focus(); return; }
    if (!captcha) return setErr("Selesaikan dulu pemeriksaan keamanan.");
    setBusy(true);
    try { await api("/api/auth/forgot-password", { json: { email: email.trim(), captcha }, silent: true }); setSent(true); setSisa(ULANG); }
    catch (x) { setErr((x as Error).message); } finally { setBusy(false); setReload((n) => n + 1); }
  }, [email, captcha, setSisa]);
  const kembali = <Link href="/sign-in" className="ei-link self-center">Kembali ke halaman masuk</Link>;
  if (sent) return (
    <>
      <Judul t="Cek email Anda" s={<>Bila <b className="break-words text-ei-navy">{email.trim()}</b> punya akun, tautannya sudah kami kirim. Tautan berlaku 30 menit dan hanya bisa dipakai sekali.</>} />
      <p className="ei-small">Belum diterima? Cek folder spam.{sisa > 0 ? ` Kirim ulang tersedia dalam ${sisa} detik.` : ""}</p>
      <Salah teks={err} />
      {sisa <= 0 && <Captcha id onChange={setCaptcha} reload={reload} />}
      <button type="button" className="ei-btn-line" disabled={sisa > 0 || busy} onClick={() => kirim()}>Kirim ulang tautan</button>
      {kembali}
    </>
  );
  return (
    <form noValidate onSubmit={kirim} className="flex flex-col gap-5">
      <Judul t="Atur ulang kata sandi" s="Masukkan email akun Anda. Kami akan mengirim tautan untuk membuat kata sandi baru." />
      <Salah teks={err} />
      <Field ref={ref} label="Email" type="email" autoComplete="email" placeholder="nama@kampus.ac.id" value={email} error={errE} onChange={(e) => { setEmail(e.target.value); setErrE(""); }} />
      <Captcha id onChange={setCaptcha} reload={reload} />
      <button className="ei-btn-blue" disabled={busy}>{busy ? "Mengirim…" : "Kirim tautan"}</button>
      {kembali}
    </form>
  );
}

function Baru() {
  const token = useSearchParams().get("token") ?? "";
  const [state, setState] = useState<"cek" | "form" | "habis" | "selesai">("cek");
  const [password, setPassword] = useState("");
  const [nama, setNama] = useState<string | null>(null);
  const [err, setErr] = useState(""), [errP, setErrP] = useState("");
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { api<{ valid: boolean }>(`/api/auth/reset-password?token=${encodeURIComponent(token)}`).then((d) => setState(d.valid ? "form" : "habis")).catch(() => setState("form")); }, [token]);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    if (password.length < 8) { setErrP(PESAN.sandi); ref.current?.focus(); return; }
    setBusy(true);
    try { setNama((await api<{ name: string | null }>("/api/auth/reset-password", { json: { token, password }, silent: true })).name); setState("selesai"); }
    catch (x) { if (/reset link is invalid/i.test((x as ApiError).data?.error ?? "")) setState("habis"); else setErr((x as Error).message); } finally { setBusy(false); }
  }
  if (state === "cek") return <Judul t="Memeriksa tautan Anda" s="Tunggu sebentar." />;
  if (state === "habis") return <>
    <Judul t="Tautan sudah tidak berlaku" s="Tautan hanya berlaku 30 menit dan sekali pakai. Minta tautan baru, lalu buka email yang terbaru." />
    <Link href="/forgot-password" className="ei-btn-blue">Kirim tautan baru</Link>
    <Link href="/sign-in" className="ei-link self-center">Kembali ke halaman masuk</Link>
  </>;
  if (state === "selesai") return <>
    <Judul t="Kata sandi baru tersimpan" s={`${nama ? `${nama}, sekarang` : "Sekarang"} Anda bisa masuk dengan kata sandi baru. Bila akun sempat terkunci, kuncinya sudah terbuka.`} />
    <Link href="/sign-in" className="ei-btn-blue">Masuk</Link>
  </>;
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      <Judul t="Buat kata sandi baru" s="Pakai kata sandi yang tidak Anda gunakan di tempat lain." />
      <Salah teks={err} />
      <PasswordField ref={ref} label="Kata sandi baru" autoComplete="new-password" value={password} error={errP} hint={password.length >= 8 ? "Sudah memenuhi syarat." : "Minimal 8 karakter."} onChange={(e) => { setPassword(e.target.value); setErrP(""); }} />
      <button className="ei-btn-blue" disabled={busy}>{busy ? "Menyimpan…" : "Simpan kata sandi"}</button>
    </form>
  );
}

const Bungkus = ({ children }: { children: React.ReactNode }) => <AuthShell><Suspense>{children}</Suspense></AuthShell>;
export const HalamanMasuk = () => <Bungkus><Masuk /></Bungkus>;
export const HalamanDaftar = () => <Bungkus><Daftar /></Bungkus>;
export const HalamanLupa = () => <Bungkus><Lupa /></Bungkus>;
export const HalamanBaru = () => <Bungkus><Baru /></Bungkus>;
