"use client";

import { DenganProgram } from "@/components/ei/PesertaShell";
import { TesSaya } from "@/components/ei/TesSaya";

export default function Page() { return <DenganProgram>{(p) => <TesSaya p={p} />}</DenganProgram>; }
