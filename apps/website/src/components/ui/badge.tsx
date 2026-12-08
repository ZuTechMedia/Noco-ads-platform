import { cn } from "@/lib/utils";

export function Badge({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border border-[var(--line)] px-2.5 py-0.5 text-xs font-semibold tracking-wide uppercase",
        className,
      )}
      {...props}
    />
  );
}
