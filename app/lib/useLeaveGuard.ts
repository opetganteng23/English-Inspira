"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { askConfirm } from "@/components/Feedback";

/** Peringatkan sebelum meninggalkan halaman yang punya perubahan belum disimpan (tautan di dalam aplikasi maupun menutup tab). */
export function useLeaveGuard(dirty: boolean) {
  const router = useRouter();
  useEffect(() => {
    if (!dirty) return;
    const unload = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    const click = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.origin !== location.origin || a.pathname.startsWith("/api/") || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault(); e.stopPropagation();
      void askConfirm("Your changes are not saved yet.", { title: "Leave without saving?", confirmLabel: "Leave without saving", cancelLabel: "Stay here", danger: true }).then((ok) => { if (ok) router.push(a.pathname + a.search + a.hash); });
    };
    window.addEventListener("beforeunload", unload);
    document.addEventListener("click", click, true);
    return () => { window.removeEventListener("beforeunload", unload); document.removeEventListener("click", click, true); };
  }, [dirty, router]);
}
