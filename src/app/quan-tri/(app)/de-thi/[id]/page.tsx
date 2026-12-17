import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ExamEditor } from "@/components/admin/ExamEditor";
import { getExam } from "@/lib/admin/exams";
import { requireUser } from "@/lib/admin/session";

export const metadata: Metadata = { title: "Sửa đề thi" };

export default async function EditExamPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser("exams");
  const { id } = await params;
  const exam = await getExam(Number(id));
  if (!exam) notFound();
  return <ExamEditor initial={{ id: exam.id, levelId: exam.levelId, status: exam.status, sort: exam.sort, draft: exam.draft }} />;
}
