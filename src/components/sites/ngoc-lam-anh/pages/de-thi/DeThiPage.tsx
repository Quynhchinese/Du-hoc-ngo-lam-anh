import { PageShell } from "../../PageShell";
import { DeThiLevel } from "./DeThiLevel";
import type { Exam } from "./exams";
import "./de-thi.css";

export function DeThiPage({ levelId, examId, extra = [] }: { levelId?: string; examId?: string; extra?: Exam[] }) {
  return (
    <PageShell active="thi-thu">
      <div className="pg-de-thi">
        <DeThiLevel key={`${levelId ?? ""}/${examId ?? ""}`} levelId={levelId} examId={examId} extra={extra} />
      </div>
    </PageShell>
  );
}
