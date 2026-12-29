"use client";

import { DenganProgram } from "@/components/ei/PesertaShell";
import { HalamanLatihan } from "@/components/ei/Latihan";

export default function Page() { return <DenganProgram>{(p) => <HalamanLatihan p={p} />}</DenganProgram>; }
