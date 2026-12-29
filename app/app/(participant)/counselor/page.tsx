"use client";

import { DenganProgram } from "@/components/ei/PesertaShell";
import { HalamanCounselor } from "@/components/ei/Counselor";

export default function Halaman() { return <DenganProgram>{(p) => <HalamanCounselor p={p} />}</DenganProgram>; }
