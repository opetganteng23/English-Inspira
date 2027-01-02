import Link from "next/link";

const STEPS = [
  ["/admin/question-bank", "Question Bank", "Write or import questions"],
  ["/admin/tests", "Tests & quizzes", "Put questions together"],
  ["/admin/courses", "Courses & Units", "Attach quizzes to lessons"],
] as const;

/** Alur kerja konten dari soal sampai dipakai. Langkah ketiga hanya untuk kuis kursus. */
export function ContentFlow({ step, learning }: { step: 1 | 2 | 3; learning?: boolean }) {
  return (
    <ol aria-label="Content workflow" className="flex gap-2 text-sm">
      {STEPS.slice(0, learning ? 3 : 2).map(([href, name, what], i) => {
        const on = step === i + 1;
        return (
          <li key={href} className="min-w-0 flex-1">
            <Link href={i === 1 && learning ? `${href}?group=learning` : href} aria-current={on ? "step" : undefined} className={`flex h-full items-center gap-3 rounded-xl border px-2.5 py-2 max-sm:flex-col max-sm:items-start max-sm:gap-1 max-sm:text-xs sm:px-3 sm:py-2.5 ${on ? "border-brand bg-brand-tint" : "border-line bg-white hover:border-brand"}`}>
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${on ? "bg-brand text-white" : "bg-canvas text-ink-soft"}`}>{i + 1}</span>
              <span><b className="block text-navy">{name}</b><span className="text-xs text-ink-soft max-sm:hidden">{what}</span></span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
