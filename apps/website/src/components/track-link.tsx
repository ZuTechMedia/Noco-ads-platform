"use client";

export function TrackLink({
  code,
  type,
  href,
  className,
  children,
}: {
  code: string;
  type: "CALL_CLICK" | "WEBSITE_CLICK" | "DIRECTION_CLICK";
  href: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <a
      className={className}
      href={href}
      onClick={() => {
        const body = JSON.stringify({ code, type });
        if (navigator.sendBeacon) navigator.sendBeacon("/api/events", new Blob([body], { type: "application/json" }));
        else void fetch("/api/events", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true });
      }}
    >
      {children}
    </a>
  );
}
