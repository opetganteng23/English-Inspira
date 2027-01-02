import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { cekSertifikat } from "@/lib/verifikasi";
import { tglId } from "@/lib/tanggal";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Sertifikat EPTA dari English Inspira AI";

const huruf = (f: string) => readFile(path.join(process.cwd(), "public/fonts", f));

/** Gambar pratinjau di LinkedIn dan WhatsApp. Skor yang disembunyikan pemiliknya tidak pernah masuk ke gambar. */
export default async function Gambar({ params }: { params: { number: string } }) {
  const [c, biasa, tebal] = await Promise.all([cekSertifikat(params.number), huruf("poppins-400.ttf"), huruf("poppins-700.ttf")]);
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", background: "#0b2f55", padding: 48 }}>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, background: "#fffdf6", border: "10px solid #e3b04b", borderRadius: 36, padding: 56, color: "#0b2f55" }}>
        <div style={{ display: "flex", fontSize: 32, fontWeight: 700 }}>English Inspira AI</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 30, color: "#42566c" }}>{c?.resmi ? "Sertifikat tes resmi EPTA" : c ? "Laporan hasil simulasi EPTA" : "Periksa sertifikat EPTA"}</div>
          {c && <div style={{ display: "flex", fontSize: c.nama.length > 26 ? 52 : 72, fontWeight: 700 }}>{c.nama}</div>}
          {c?.resmi && c.skor && <div style={{ display: "flex", fontSize: 42, color: "#1b5791" }}>{`Skor resmi ${c.skor}`}</div>}
        </div>
        <div style={{ display: "flex", fontSize: 26, color: "#42566c" }}>{c ? `${tglId(c.tanggal)} · ${c.nomor}` : "Nomor tidak ditemukan"}</div>
      </div>
    </div>, { ...size, fonts: [{ name: "Poppins", data: biasa, weight: 400 }, { name: "Poppins", data: tebal, weight: 700 }] });
}
