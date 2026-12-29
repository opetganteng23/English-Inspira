"use client";

import { DenganProgram } from "@/components/ei/PesertaShell";
import { Beranda } from "@/components/ei/Beranda";

export default function Page() {
  return <DenganProgram>{(p) => <Beranda p={p} />}</DenganProgram>;
}
