import Link from "next/link";
import { Logo } from "@/components/Logo";
import { getSignedInUser } from "@/lib/auth";

export const metadata = { title: "Support | English Inspira AI" };
export const dynamic = "force-dynamic";

const HOME: Record<string, string> = { participant: "/home", coach: "/coach", inst_admin: "/institution" };

// Halaman bantuan berdiri sendiri: bisa dibuka tanpa login (dari sign-in atau tautan email) maupun oleh pengguna yang login.
export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await getSignedInUser();
  const back = user ? HOME[user.role] ?? "/admin" : "/sign-in";
  if (!user || user.role === "participant") return (
    <div lang="id" className="min-h-dvh bg-white text-ei-navy">
      <header className="flex items-center justify-between bg-ei-pale px-4 py-3 sm:px-6"><Link href={back} className="font-display text-lg font-bold">English Inspira AI</Link><Link href={user ? "/help" : back} className="ei-link">{user ? "Kembali ke Bantuan" : "Kembali ke Masuk"}</Link></header>
      <main className="mx-auto w-full max-w-[800px] px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
  return (
    <div className="min-h-dvh bg-canvas">
      <header className="flex items-center justify-between border-b border-line bg-white px-4 py-3 sm:px-6">
        <Logo dark />
        <Link href={back} className="text-sm font-semibold text-brand">{user ? "← Back to the app" : "← Sign in"}</Link>
      </header>
      <main className="mx-auto w-full max-w-3xl p-4 sm:p-6">{children}</main>
    </div>
  );
}
