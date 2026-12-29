"use client";

import { DenganProgram } from "@/components/ei/PesertaShell";
import { HalamanSimulasi } from "@/components/ei/Simulasi";

export default function Halaman() { return <DenganProgram>{(p) => <HalamanSimulasi p={p} />}</DenganProgram>; }
