import { redirect } from "next/navigation";
import { getSignedInUser } from "@/lib/auth";
import { Logo } from "@/components/Logo";
import { splitName } from "@/lib/person-name";
import { ConsentForm } from "./ConsentForm";
import { PersetujuanData } from "@/components/ei/Persetujuan";

export const metadata = { title: "Persetujuan data | English Inspira AI" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const u = await getSignedInUser();
  if (!u) redirect("/sign-in");
  if (u.status !== "invited") redirect("/");
  const p = { email: u.email, initialGivenName: u.givenName ?? splitName(u.name).givenName, initialSurname: u.surname ?? splitName(u.name).surname, initialPhone: u.phone ?? "" };
  if (u.role === "participant") return <PersetujuanData {...p} />;
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[560px] flex-col gap-6 p-4 sm:p-8">
      <Logo />
      <ConsentForm {...p} />
    </main>
  );
}
