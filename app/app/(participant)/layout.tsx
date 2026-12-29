import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSignedInUser } from "@/lib/auth";
import { PesertaShell } from "@/components/ei/PesertaShell";

export const metadata: Metadata = { title: "English Inspira AI" };

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await getSignedInUser();
  if (!user) redirect("/sign-in");
  if (user.status === "invited") redirect("/consent");
  if (user.role !== "participant" && user.role !== "admin") redirect("/");
  return <PesertaShell ended={user.accessEnded} preview={user.role === "admin"}>{children}</PesertaShell>;
}
