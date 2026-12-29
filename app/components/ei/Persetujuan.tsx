"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { api } from "@/lib/client";
import { PESAN } from "@/lib/pesan";
import { validPhone } from "@/lib/person-name";
import { AuthShell } from "./Auth";
import { Field, Judul, Salah } from "./ui";

/** Masuk pertama kali: pastikan nama dan setujui penggunaan data (UU PDP). */
export function PersetujuanData({ email, initialGivenName, initialSurname, initialPhone }: { email: string; initialGivenName: string; initialSurname: string; initialPhone: string }) {
  const [v, setV] = useState({ givenName: initialGivenName, surname: initialSurname, phone: initialPhone });
  const [agree, setAgree] = useState(false);
  const [e1, setE1] = useState({ givenName: "", phone: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const rN = useRef<HTMLInputElement>(null), rP = useRef<HTMLInputElement>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    const s = { givenName: v.givenName.trim() ? "" : PESAN.namaDepan, phone: v.phone && !validPhone(v.phone) ? PESAN.telepon : "" };
    setE1(s);
    if (s.givenName) return rN.current?.focus();
    if (s.phone) return rP.current?.focus();
    if (!agree) return setErr("Centang persetujuan data untuk melanjutkan.");
    setBusy(true);
    try { await api("/api/me/consent", { json: { consent: true, ...v }, silent: true }); window.location.href = "/"; }
    catch (x) { setErr((x as Error).message); setBusy(false); }
  }
  return (
    <AuthShell>
      <form noValidate onSubmit={submit} className="flex flex-col gap-5">
        <Judul t={v.givenName ? `Selamat datang, ${v.givenName.split(" ")[0]}` : "Selamat datang"} s={<>Akun <b className="break-words text-ei-navy">{email}</b> sudah dibuat. Tinggal satu langkah lagi.</>} />
        <Salah teks={err} />
        <div className="grid gap-5 sm:grid-cols-2">
          <Field ref={rN} label="Nama depan" autoComplete="given-name" value={v.givenName} error={e1.givenName} hint="Sesuai KTP atau paspor." onChange={(e) => setV({ ...v, givenName: e.target.value })} />
          <Field label={<>Nama belakang <span className="font-normal text-ei-muted">(opsional)</span></>} autoComplete="family-name" value={v.surname} onChange={(e) => setV({ ...v, surname: e.target.value })} />
        </div>
        <Field ref={rP} label={<>Nomor telepon <span className="font-normal text-ei-muted">(opsional)</span></>} inputMode="tel" autoComplete="tel" placeholder="0812 5550 1234" value={v.phone} error={e1.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} />
        <label className="flex cursor-pointer items-start gap-3 text-base text-ei-navy">
          <input type="checkbox" className="ei-check mt-0.5" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span>Saya setuju data pribadi dan data belajar saya diproses sesuai <Link className="font-semibold text-ei-blue underline" href="/privacy" target="_blank">Kebijakan Privasi</Link> dan <Link className="font-semibold text-ei-blue underline" href="/terms" target="_blank">Syarat dan Ketentuan</Link>, termasuk membagikan hasil belajar saya kepada institusi dan coach saya.</span>
        </label>
        <button className="ei-btn-blue" disabled={busy}>{busy ? "Menyimpan…" : "Setuju dan lanjut"}</button>
      </form>
    </AuthShell>
  );
}
