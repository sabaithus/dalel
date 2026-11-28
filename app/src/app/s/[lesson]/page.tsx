import { notFound } from "next/navigation";
import { getLesson } from "@/lib/content";
import StudentFlow from "@/components/StudentFlow";

export default async function StudentPage({ params, searchParams }: PageProps<"/s/[lesson]">) {
  const { lesson: id } = await params;
  const sp = await searchParams;
  const lesson = getLesson(id);
  if (!lesson) notFound();
  const m = sp.mode;
  const mode = m === "self" || m === "limited" || m === "allowed" ? m : "self";
  return <StudentFlow lesson={lesson} mode={mode} />;
}

// Страница зависит от параметров запроса — рендерится на каждый запрос.
export const instant = false;
