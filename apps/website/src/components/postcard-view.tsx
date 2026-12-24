import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { rectPercent, type SlotConfig } from "@/lib/layout/geometry";
import type { FaceItem } from "@/lib/layout/view";
import { EDDM_ADDRESS, EDDM_INDICIA_LINES } from "@/lib/print/indicia";

export function Postcard({
  config,
  title,
  monthLabel,
  front,
  back,
  cardQr = false,
}: {
  config: SlotConfig;
  title: string;
  monthLabel: string;
  front: FaceItem[];
  back: FaceItem[];
  cardQr?: boolean;
}) {
  return (
    <div className="grid gap-8">
      <Face config={config} label="Front" kicker={title} sub={monthLabel} items={front} indicia={false} cardQr={cardQr} />
      <Face config={config} label="Back" kicker="EDDM Retail" sub={EDDM_ADDRESS} items={back} indicia />
    </div>
  );
}

function Face({
  config,
  label,
  kicker,
  sub,
  items,
  indicia,
  cardQr = false,
}: {
  config: SlotConfig;
  label: string;
  kicker: string;
  sub: string;
  items: FaceItem[];
  indicia: boolean;
  cardQr?: boolean;
}) {
  return (
    <section aria-labelledby={`${label}-heading`}>
      <h2 id={`${label}-heading`} className="font-serif text-2xl">{label}</h2>
      <div data-keep-light className="relative mt-3 w-full overflow-hidden rounded-xl shadow-xl" style={{ aspectRatio: `${config.postcardWidthIn} / ${config.postcardHeightIn}`, background: "var(--paper)", border: "1px solid var(--line)" }}>
        <div
          className="absolute flex items-center justify-between gap-3 px-3 text-white"
          style={{
            left: `${(config.marginXIn / config.postcardWidthIn) * 100}%`,
            top: `${(config.marginTopIn / config.postcardHeightIn) * 100}%`,
            width: `${((config.postcardWidthIn - config.marginXIn * 2) / config.postcardWidthIn) * 100}%`,
            height: `${(config.headerHeightIn / config.postcardHeightIn) * 100}%`,
            background: "var(--hero)",
          }}
        >
          <div className="min-w-0">
            <p className="truncate font-serif text-[clamp(12px,2vw,22px)] leading-none">{kicker}</p>
            <p className="truncate text-[clamp(8px,1.2vw,12px)] text-white/80">{sub}</p>
          </div>
          {indicia ? (
            <div className="shrink-0 border border-white/80 px-1.5 py-0.5 text-left text-[7px] leading-tight tracking-wide sm:text-[9px]">
              {EDDM_INDICIA_LINES.map((line) => (
                <div key={line}>{line}</div>
              ))}
            </div>
          ) : cardQr ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img data-keep-light src="/api/card-qr" alt="QR code for this month's digital postcard" className="h-12 w-12 shrink-0 bg-white p-0.5 sm:h-16 sm:w-16" />
          ) : null}
        </div>
        {items.map((item) => {
          const box = rectPercent(config, item.rect);
          return (
            <Slot
              key={item.key}
              href={item.href}
              label={`${item.numberLabel}. ${item.title}. ${item.detail}`}
              className="absolute overflow-hidden border border-black/15 bg-white p-1 text-left"
              style={{ left: `${box.left}%`, top: `${box.top}%`, width: `${box.width}%`, height: `${box.height}%` }}
            >
              <span className="absolute left-1 top-1 z-10 rounded bg-white/90 px-1 text-[10px] font-semibold text-[var(--brand)]">{item.numberLabel}</span>
              {item.imageUrl ? (
                // Approved print art is a generated PNG, not a static import.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.imageUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="flex h-full flex-col justify-end">
                  <span>
                    <span className="block font-serif text-[clamp(10px,1.4vw,16px)] leading-tight">{item.title}</span>
                    <span className="block text-[10px] text-muted">{item.detail}</span>
                  </span>
                </span>
              )}
            </Slot>
          );
        })}
      </div>
      <ol className="mt-3 grid gap-2 sm:hidden">
        {items.map((item) => (
          <li key={`${item.key}-row`}>
            <Slot href={item.href} label={`${item.numberLabel}. ${item.title}`} className="flex min-h-11 items-center justify-between rounded-lg border border-[var(--line)] bg-white px-3 py-2">
              <span><span className="font-semibold">{item.numberLabel}. {item.title}</span><span className="block text-xs text-muted">{item.detail}</span></span>
            </Slot>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Slot({
  href,
  label,
  className,
  style,
  children,
}: {
  href: string;
  label: string;
  className: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  if (!href) {
    return (
      <div className={className} style={style} aria-label={label}>
        {children}
      </div>
    );
  }
  return (
    <Link href={href} aria-label={label} className={className} style={style}>
      {children}
    </Link>
  );
}
