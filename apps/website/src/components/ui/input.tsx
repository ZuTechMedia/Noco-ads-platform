import { cn } from "@/lib/utils";

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "h-11 w-full rounded-md border border-[var(--line)] bg-white px-3 text-sm text-ink outline-none focus:border-[var(--brand)]",
        className,
      )}
      {...props}
    />
  );
}
