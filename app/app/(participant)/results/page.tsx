"use client";

import { DenganProgram } from "@/components/ei/PesertaShell";
import { HasilUtama } from "@/components/ei/HasilTes";

export default function Halaman() { return <DenganProgram>{(p) => <HasilUtama p={p} />}</DenganProgram>; }
