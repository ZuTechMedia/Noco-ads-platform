import { describePipeline, type PipelineInput } from "@/lib/pipeline/stages";

const tone: Record<string, string> = {
  complete: "border-[#1f6b45] bg-[#e7f3ec]",
  current: "border-[var(--brand)] bg-white",
  blocked: "border-[#8a3b12] bg-[#f8efe6]",
  upcoming: "border-[var(--line)] bg-white/60",
};

export function PipelineSteps({ input }: { input: PipelineInput }) {
  const progress = describePipeline(input);
  return (
    <ol className="grid gap-2 sm:grid-cols-5">
      {progress.steps.map((step, index) => (
        <li key={step.id} className={`rounded-2xl border p-3 ${tone[step.state]}`}>
          <p className="text-xs uppercase tracking-wide text-[#5c564e]">Stage {index + 1}</p>
          <p className="font-serif text-lg leading-tight">{step.label}</p>
          <p className="mt-1 text-xs font-semibold uppercase">{step.state === "complete" ? "Done" : step.state === "blocked" ? "Waiting" : step.state === "current" ? "Now" : "Later"}</p>
          <p className="mt-1 text-xs text-[#5c564e]">{step.detail}</p>
        </li>
      ))}
    </ol>
  );
}
