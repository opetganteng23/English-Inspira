"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/client";
import { useApi } from "@/lib/useApi";
import { uploadImage } from "@/lib/compress-image";
import { PENDIDIKAN, TARGETS, TUJUAN, namaLevel, teksTarget } from "@/lib/istilah";
import { PESAN } from "@/lib/pesan";
import { tglId } from "@/lib/tanggal";
import { askConfirm } from "@/components/Feedback";
import { useProgram } from "./PesertaShell";
import { Field, Gagal, Memuat, PasswordField, Salah } from "./ui";

type Me = { hasPassword?: boolean; avatarAssetId?: string | null; emailPrefs?: { reminders: boolean; progress: boolean }; name: string | null; givenName?: string; surname?: string; email: string; phone: string | null; education: string | null; targetScore: number | null; goal: string | null; institution: { name: string } | null; level: { name: string } | null; nameLocked: boolean };
type Isian = { givenName: string; surname: string; phone: string; education: string; targetScore: number | null; goal: string };
const TAB = [["data", "Data & tujuan"], ["akun", "Akun & keamanan"], ["privasi", "Notifikasi & privasi"]] as const;
type Tab = (typeof TAB)[number][0];
const dari = (m: Me): Isian => ({ givenName: m.givenName ?? "", surname: m.surname ?? "", phone: m.phone ?? "", education: m.education ?? "", targetScore: m.targetScore, goal: m.goal ?? "" });

function Kepala({ me, onChanged }: { me: Me; onChanged: () => void }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  async function ganti(file?: File) {
    if (!file) return;
    setBusy(true); setErr("");
    try { const a = await uploadImage(file, { sensitive: true, maxSide: 512, maxBytes: 150 * 1024 }); await api("/api/me", { method: "PATCH", json: { avatarAssetId: a.id } }); onChanged(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <div className="flex flex-col gap-2"><div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-5">
        <span className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-ei-gold font-display text-3xl font-bold">
          {me.avatarAssetId
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={`/api/assets/${me.avatarAssetId}`} alt="Foto profil Anda" className="h-full w-full object-cover" /> : <span aria-hidden>{(me.name ?? me.email)[0].toUpperCase()}</span>}
        </span>
        <div className="min-w-0"><h1 className="ei-h1 break-words">{me.name || "Profil Anda"}</h1><p className="ei-sub break-all">{me.email}</p></div>
      </div>
      <label className="ei-btn-line cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ei-blue">{busy ? "Mengunggah…" : "Ganti foto"}<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={(e) => ganti(e.target.files?.[0])} /></label>
    </div><Salah teks={err} /></div>
  );
}

function Kelengkapan({ me, sampai }: { me: Me; sampai: string | null }) {
  const isi: [string, boolean][] = [["nama", !!me.name], ["email", true], ["nomor telepon", !!me.phone], ["pendidikan", !!me.education], ["tujuan", !!me.goal], ["target skor", !!me.targetScore]];
  const n = isi.filter(([, x]) => x).length, kurang = isi.filter(([, x]) => !x).map(([k]) => k);
  return (
    <section className="on-dark flex flex-col gap-5 rounded-3xl bg-ei-navy p-6 text-white lg:flex-row lg:items-center lg:gap-8">
      <div className="flex min-w-0 flex-1 flex-col gap-2"><p className="font-display text-lg font-bold">Profil {n} dari 6 terisi</p><div aria-hidden className="h-2.5 overflow-hidden rounded-full bg-[#37608c]"><div className="h-full rounded-full bg-ei-gold" style={{ width: `${(n / 6) * 100}%` }} /></div><p className="text-[15px] text-ei-on-navy">{kurang.length ? `Belum diisi: ${kurang.join(", ")}` : "Semua data sudah lengkap."}</p></div>
      <dl className="grid gap-4 sm:grid-cols-3">{[["Institusi", me.institution?.name ?? "Belum terhubung"], ["Level", me.level ? namaLevel(me.level.name) : "Setelah tes awal"], ["Akses sampai", sampai ? tglId(sampai) : "Tanpa batas"]].map(([k, v]) => <div key={k}><dt className="text-[15px] text-ei-on-navy">{k}</dt><dd className="font-semibold">{v}</dd></div>)}</dl>
    </section>
  );
}

function DataTujuan({ me, onSaved, onKotor }: { me: Me; onSaved: () => Promise<void>; onKotor: (k: boolean) => void }) {
  const awal = useMemo(() => dari(me), [me]);
  const [f, setF] = useState(awal), [err, setErr] = useState(""), [salah, setSalah] = useState<{ givenName?: string; phone?: string }>({}), [busy, setBusy] = useState(false);
  useEffect(() => setF(awal), [awal]);
  const kotor = JSON.stringify(f) !== JSON.stringify(awal);
  useEffect(() => { onKotor(kotor); if (!kotor) return; const h = (e: BeforeUnloadEvent) => e.preventDefault(); window.addEventListener("beforeunload", h); return () => window.removeEventListener("beforeunload", h); }, [kotor, onKotor]);
  async function simpan(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    const d = f.phone.replace(/\D/g, ""), s = { ...(!f.givenName.trim() ? { givenName: PESAN.namaDepan } : {}), ...(f.phone && (d.length < 9 || d.length > 15) ? { phone: PESAN.telepon } : {}) };
    setSalah(s); if (Object.keys(s).length) return;
    setBusy(true);
    try {
      await api("/api/me", { method: "PATCH", json: { ...(me.nameLocked ? {} : { givenName: f.givenName.trim(), surname: f.surname.trim() }), phone: f.phone, ...(f.education ? { education: f.education } : {}), ...(f.targetScore ? { targetScore: f.targetScore } : {}), ...(f.goal ? { goal: f.goal } : {}) } });
      await onSaved();
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }
  return (
    <form onSubmit={simpan} noValidate className="flex flex-col gap-8">
      <div className="grid gap-10 lg:grid-cols-2">
        <section className="flex flex-col gap-5"><h2 className="ei-h2">Data diri</h2>
          <Field label="Nama depan" hint={me.nameLocked ? "Terkunci karena sudah dipakai untuk tes resmi. Hubungi admin bila perlu diperbaiki." : "Sesuai KTP atau paspor, karena dipakai di sertifikat."} autoComplete="given-name" maxLength={60} disabled={me.nameLocked} value={f.givenName} error={salah.givenName} onChange={(e) => setF({ ...f, givenName: e.target.value })} />
          <Field label="Nama belakang" hint="Kosongkan jika nama Anda satu kata." autoComplete="family-name" maxLength={60} disabled={me.nameLocked} value={f.surname} onChange={(e) => setF({ ...f, surname: e.target.value })} />
          <Field label="Nomor telepon" hint="Contoh: 0812 5550 1234" type="tel" inputMode="tel" autoComplete="tel" value={f.phone} error={salah.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
          <label className="flex flex-col gap-1.5"><span className="ei-label">Pendidikan terakhir</span><select className="ei-field" value={f.education} onChange={(e) => setF({ ...f, education: e.target.value })}><option value="" disabled>Pilih pendidikan</option>{Object.entries(PENDIDIKAN).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        </section>
        <section className="flex flex-col gap-5"><h2 className="ei-h2">Tujuan belajar</h2>
          <div className="flex flex-col gap-2"><span id="tujuan" className="ei-label">Untuk apa skor EPTA Anda?</span><div role="group" aria-labelledby="tujuan" className="flex flex-col gap-2">{Object.entries(TUJUAN).map(([k, l]) => <button key={k} type="button" aria-pressed={f.goal === k} className="ei-seg !justify-start" onClick={() => setF({ ...f, goal: k })}>{l}</button>)}</div></div>
          <div className="flex flex-col gap-2"><span id="target" className="ei-label">Target skor</span><div role="group" aria-labelledby="target" className="!grid !grid-cols-4 gap-2">{TARGETS.map((t) => <button key={t} type="button" aria-pressed={f.targetScore === t} className="ei-seg !px-1" onClick={() => setF({ ...f, targetScore: t })}>{teksTarget(t)}</button>)}</div><p className="ei-small">Dipakai untuk menyusun rencana belajar di Beranda.</p></div>
        </section>
      </div>
      <Salah teks={err} />
      <div className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-3 ${kotor ? "sticky bottom-3 border border-ei-border bg-white shadow-lg" : "bg-ei-pale"}`}><p role="status" className="font-semibold">{kotor ? "Ada perubahan yang belum disimpan" : "Semua perubahan sudah tersimpan"}</p>{kotor && <div className="flex gap-2"><button type="button" className="ei-btn-line" onClick={() => { setF(awal); setSalah({}); setErr(""); }}>Batalkan</button><button className="ei-btn-blue !min-h-[48px]" disabled={busy}>{busy ? "Menyimpan…" : "Simpan"}</button></div>}</div>
    </form>
  );
}

function UbahEmail({ onDone, onTutup }: { onDone: (t: string) => void; onTutup: () => void }) {
  const [email, setEmail] = useState(""), [kode, setKode] = useState(""), [terkirim, setTerkirim] = useState(false), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  async function kirim(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    if (!terkirim && !/^\S+@\S+\.\S+$/.test(email)) return setErr(PESAN.email);
    setBusy(true);
    try { if (!terkirim) { await api("/api/me/email", { json: { newEmail: email }, silent: true }); setTerkirim(true); } else { await api("/api/me/email", { method: "PUT", json: { newEmail: email, code: kode }, silent: true }); onDone(`Email Anda sekarang ${email}.`); } } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }
  return <form onSubmit={kirim} noValidate className="ei-card my-3 flex flex-col gap-4">{terkirim ? <Field label={`Kode dari ${email}`} hint="Enam angka, berlaku 5 menit." inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={kode} error={err} onChange={(e) => setKode(e.target.value.replace(/\D/g, ""))} /> : <Field label="Email baru" hint="Kami mengirim kode ke alamat ini. Email lama tetap berlaku sampai Anda memasukkan kodenya." type="email" autoComplete="email" value={email} error={err} onChange={(e) => setEmail(e.target.value)} />}<div className="flex flex-wrap gap-3"><button className="ei-btn-blue" disabled={busy || (terkirim && kode.length !== 6)}>{busy ? "Memproses…" : terkirim ? "Ganti email" : "Kirim kode"}</button><button type="button" className="ei-btn-line !min-h-[52px]" onClick={onTutup}>Batal</button></div></form>;
}
function UbahSandi({ punya, onDone, onTutup }: { punya: boolean; onDone: (t: string) => void; onTutup: () => void }) {
  const [lama, setLama] = useState(""), [baru, setBaru] = useState(""), [err, setErr] = useState(""), [pendek, setPendek] = useState(false), [busy, setBusy] = useState(false);
  async function kirim(e: React.FormEvent) { e.preventDefault(); setErr(""); if (baru.length < 8) return setPendek(true); setBusy(true); try { await api("/api/me/password", { json: { ...(punya ? { current: lama } : {}), password: baru }, silent: true }); onDone("Kata sandi baru sudah tersimpan."); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); } }
  return <form onSubmit={kirim} noValidate className="ei-card my-3 flex flex-col gap-4">{punya && <PasswordField label="Kata sandi sekarang" autoComplete="current-password" value={lama} onChange={(e) => setLama(e.target.value)} />}<PasswordField label="Kata sandi baru" hint="Minimal 8 karakter." autoComplete="new-password" value={baru} error={pendek ? PESAN.sandi : undefined} onChange={(e) => { setBaru(e.target.value); setPendek(false); }} /><Salah teks={err} /><div className="flex flex-wrap gap-3"><button className="ei-btn-blue" disabled={busy || (punya && !lama)}>{busy ? "Menyimpan…" : "Simpan kata sandi"}</button><button type="button" className="ei-btn-line !min-h-[52px]" onClick={onTutup}>Batal</button></div></form>;
}
function Akun({ me, onChanged }: { me: Me; onChanged: () => Promise<void> }) {
  const router = useRouter();
  const [buka, setBuka] = useState<"email" | "sandi" | null>(null), [ok, setOk] = useState("");
  const selesai = (t: string) => { setOk(t); setBuka(null); void onChanged(); };
  async function keluar() { if (!(await askConfirm("Jawaban dan progres Anda sudah tersimpan.", { title: "Keluar dari akun?", confirmLabel: "Keluar", cancelLabel: "Batal", danger: false }))) return; await fetch("/api/auth/logout", { method: "POST" }); router.push("/sign-in"); router.refresh(); }
  const baris = (j: string, t: string, a: string, on: () => void) => <div className="ei-row"><span className="min-w-0 flex-1"><b className="block font-semibold">{j}</b><span className="ei-small block break-all">{t}</span></span><button type="button" className="ei-btn-line" aria-label={a === "Ubah" ? `Ubah ${j.toLowerCase()}` : undefined} onClick={on}>{a}</button></div>;
  return (
    <section className="flex max-w-[640px] flex-col"><h2 className="ei-h2 mb-1">Cara masuk</h2>
      {ok && <p role="status" className="my-2 rounded-2xl bg-ei-pale px-4 py-3">{ok}</p>}
      {baris("Email", me.email, "Ubah", () => { setOk(""); setBuka(buka === "email" ? null : "email"); })}{buka === "email" && <UbahEmail onDone={selesai} onTutup={() => setBuka(null)} />}
      {baris("Kata sandi", "Anda juga bisa masuk dengan kode dari email", me.hasPassword ? "Ubah" : "Buat", () => { setOk(""); setBuka(buka === "sandi" ? null : "sandi"); })}{buka === "sandi" && <UbahSandi punya={!!me.hasPassword} onDone={selesai} onTutup={() => setBuka(null)} />}
      {baris("Keluar dari akun", "Progres Anda tetap tersimpan", "Keluar", keluar)}
    </section>
  );
}

function Privasi({ me }: { me: Me }) {
  const [v, setV] = useState(me.emailPrefs ?? { reminders: true, progress: true }), [err, setErr] = useState(""), [ok, setOk] = useState(false);
  const [buka, setBuka] = useState(false), [ketik, setKetik] = useState(""), [salah, setSalah] = useState(""), [kirim, setKirim] = useState("");
  async function ubah(k: "reminders" | "progress", x: boolean) { const lama = v; setV({ ...v, [k]: x }); setErr(""); setOk(false); try { await api("/api/me", { method: "PATCH", json: { emailPrefs: { [k]: x } }, silent: true }); setOk(true); } catch (e) { setV(lama); setErr((e as Error).message); } }
  async function hapus(e: React.FormEvent) { e.preventDefault(); if (ketik.trim() !== "HAPUS") return setSalah(PESAN.hapus); setSalah(""); try { const r = await api<{ message: string }>("/api/me/delete", { json: { confirm: "HAPUS" }, silent: true }); setKirim(r.message); } catch (x) { setSalah((x as Error).message); } }
  const pilihan: ["reminders" | "progress", string, string][] = [["reminders", "Pengingat", "Tenggat rencana belajar dan jadwal coaching"], ["progress", "Info progres", "Hasil tes, analisis, dan kenaikan level"]];
  return (
    <div className="grid gap-10 lg:grid-cols-2">
      <section className="flex flex-col gap-3"><h2 className="ei-h2">Email yang Anda terima</h2>
        {pilihan.map(([k, j, t]) => <label key={k} className="flex min-h-[56px] cursor-pointer items-center justify-between gap-4 py-1"><span><b className="block font-semibold">{j}</b><span className="ei-small">{t}</span></span><input type="checkbox" className="ei-check" checked={v[k]} onChange={(e) => ubah(k, e.target.checked)} /></label>)}
        <p className="ei-small">Tersimpan otomatis. Kode masuk dan perubahan jadwal tetap dikirim karena penting untuk akun Anda.</p><Salah teks={err} /><span role="status" className="ei-small font-semibold">{ok ? "✓ Tersimpan" : ""}</span>
      </section>
      <section className="flex flex-col items-start gap-3"><h2 className="ei-h2">Data Anda</h2><p>Kamera dan mikrofon Anda tidak pernah direkam. Bila tes meminta berbagi layar, tangkapan layarnya hanya dipakai untuk pengawasan tes.</p>
        <a className="ei-btn-line" href="/api/me/export" download>Unduh data saya</a>
        {kirim ? <p role="status" className="ei-cream !p-5">{kirim}</p> : !buka ? <button type="button" className="inline-flex min-h-[44px] items-center font-semibold text-ei-danger underline underline-offset-2" onClick={() => setBuka(true)}>Ajukan penghapusan data</button>
          : <form onSubmit={hapus} noValidate className="ei-card flex w-full flex-col gap-4"><p><b>Data yang sudah dihapus tidak bisa dikembalikan.</b> Admin memproses permintaan Anda, lalu menghapus data diri, hasil tes, dan percakapan Anda.</p><Field label="Ketik HAPUS untuk melanjutkan" autoComplete="off" value={ketik} error={salah} onChange={(e) => setKetik(e.target.value)} /><div className="flex flex-wrap gap-3"><button className="ei-btn min-h-[52px] bg-ei-danger text-white">Ajukan penghapusan</button><button type="button" className="ei-btn-line !min-h-[52px]" onClick={() => { setBuka(false); setKetik(""); setSalah(""); }}>Batal</button></div></form>}
      </section>
    </div>
  );
}

export function HalamanProfil() {
  const { program, reload: muatProgram } = useProgram();
  const { data: me, error, reload } = useApi<Me>("/api/me");
  const [tab, setTab] = useState<Tab>("data"), [kotor, setKotor] = useState(false);
  if (!me) return error ? <Gagal teks={error} ulang={reload} /> : <Memuat />;
  const segar = async () => { await Promise.all([reload(), muatProgram()]); };
  async function pindah(t: Tab) { if (t === tab) return; if (kotor && !(await askConfirm("Perubahan di Data & tujuan belum disimpan.", { title: "Pindah tab?", confirmLabel: "Pindah tanpa menyimpan", cancelLabel: "Tetap di sini", danger: false }))) return; setKotor(false); setTab(t); }
  return (
    <>
      <Kepala me={me} onChanged={segar} />
      <Kelengkapan me={me} sampai={program?.access.endsAt ?? null} />
      <div role="group" aria-label="Bagian profil" className="flex flex-wrap gap-2">{TAB.map(([k, l]) => <button key={k} type="button" aria-pressed={tab === k} className="ei-seg !rounded-full" onClick={() => pindah(k)}>{l}</button>)}</div>
      {tab === "data" ? <DataTujuan me={me} onSaved={segar} onKotor={setKotor} /> : tab === "akun" ? <Akun me={me} onChanged={segar} /> : <Privasi me={me} />}
    </>
  );
}
