"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { PemainSesi, type Sesi } from "@/components/ei/Latihan";
import { Gagal, Memuat } from "@/components/ei/ui";

/** Tiga contoh soal: satu dari tiap bagian, tidak dinilai. */
export default function Page() {
  const [s, setS] = useState<Sesi | null>(null), [err, setErr] = useState("");
  const jalan = useRef(false);
  const mulai = useCallback(() => { setErr(""); api<Sesi>("/api/practice", { json: { kind: "sample" }, silent: true }).then(setS).catch((e) => setErr((e as Error).message)); }, []);
  useEffect(() => { if (!jalan.current) { jalan.current = true; mulai(); } }, [mulai]);
  if (!s) return err ? <Gagal teks={err} ulang={mulai} /> : <Memuat teks="Menyiapkan contoh soal" />;
  return <PemainSesi awal={s} contoh />;
}
