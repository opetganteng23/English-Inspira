"use client";

import { DenganProgram } from "@/components/ei/PesertaShell";
import { HalamanTesResmi } from "@/components/ei/TesResmi";

export default function Halaman() { return <DenganProgram>{(p) => <HalamanTesResmi p={p} />}</DenganProgram>; }
