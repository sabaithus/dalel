import Report from "@/components/Report";

export default async function ReportPage({ params, searchParams }: PageProps<"/report/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  return <Report id={id} initialView={sp.view === "student" ? "student" : "teacher"} />;
}

// Страница зависит от параметров запроса — рендерится на каждый запрос.
export const instant = false;
