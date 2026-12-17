import type { Metadata } from "next";
import { ExamEditor } from "@/components/admin/ExamEditor";
import { LEVELS } from "@/components/sites/ngoc-lam-anh/pages/de-thi/exams";
import { requireUser } from "@/lib/admin/session";

export const metadata: Metadata = { title: "Soạn đề mới" };

export default async function NewExamPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser("exams");
  const sp = await searchParams;
  const levelId = LEVELS.find((l) => l.id === sp.cap)?.id ?? "hsk30-1";
  return <ExamEditor initial={{ levelId, status: "draft", sort: 0, draft: null }} />;
}
