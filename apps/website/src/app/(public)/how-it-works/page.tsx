export const metadata = { title: "How it works" };

const steps = [
  ["Pick a market, a size, and an open category.", "Standard and half each hold one category. A double holds two, and only if two side-by-side slots are free."],
  ["Pay the deposit.", "The deposit is not refundable. It holds the category and the specific spot, half (4-A or 4-B), or same-row pair (2-3). It is credited toward the first month. If the card payment never finishes, the unpaid hold expires."],
  ["Send the ad.", "Upload a logo, a photo, and the offer. We generate three mockups at the print size for that product, including bleed. You approve one."],
  ["Pay the balance before the deadline.", "Or start a monthly subscription at that size's price. Files lock when the print deadline passes."],
  ["We mail in the first week.", "The postcard is 12×9 inches. The back carries the USPS EDDM Retail indicia and “Local Postal Customer.” There is no permit number and no MID."],
  ["Read the results.", "Each ad has a QR code. Scans, page views, calls, website taps, and direction taps show up in your portal. You can also download social sizes from the approved ad."],
];

export default function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="font-serif text-5xl">How it works</h1>
      <ol className="mt-8 grid gap-6">
        {steps.map(([title, body], index) => (
          <li key={title} className="grid grid-cols-[auto_1fr] gap-4">
            <span className="font-serif text-3xl text-[var(--brand)]">{index + 1}</span>
            <div>
              <h2 className="font-serif text-2xl">{title}</h2>
              <p className="mt-1 text-muted">{body}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
