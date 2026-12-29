import { Suspense } from "react";
import { getSignedInUser } from "@/lib/auth";
import { StaffRequest } from "../StaffRequest";
import { SatuPesan } from "../Peserta";

/** Satu percakapan dengan tim bantuan. Peserta dan tamu memakai bahasa Indonesia, staf memakai bahasa Inggris. */
export default async function Halaman({ params }: { params: { id: string } }) {
  const u = await getSignedInUser();
  return <Suspense>{u && u.role !== "participant" ? <StaffRequest params={params} /> : <SatuPesan id={params.id} masuk={!!u} />}</Suspense>;
}
