"use client";

import { useApi } from "@/lib/useApi";
import { PemainSesi, type Sesi } from "@/components/ei/Latihan";
import { Balik, Gagal, Memuat } from "@/components/ei/ui";

export default function Page({ params }: { params: { id: string } }) {
  const { data, error, reload } = useApi<Sesi>(`/api/practice/${params.id}`);
  if (!data) return error ? <><Gagal teks={error} ulang={reload} /><Balik href="/latihan">Latihan</Balik></> : <Memuat teks="Memuat sesi latihan" />;
  if (data.status === "replaced") return <><Gagal teks="Sesi ini sudah digantikan sesi yang lebih baru." /><Balik href="/latihan">Latihan</Balik></>;
  return <PemainSesi key={data.id} awal={data} contoh={data.kind === "sample" && data.items.length > 1} />;
}
