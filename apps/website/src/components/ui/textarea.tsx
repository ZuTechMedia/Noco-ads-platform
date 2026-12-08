import { cn } from "@/lib/utils";

export function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      className={cn(
        "min-h-28 w-full rounded-md border border-[var(--line)] bg-white px-3 py-2 text-sm text-ink outline-none focus:border-[var(--brand)]",
        className,
      )}
      {...props}
    />
  );
}
