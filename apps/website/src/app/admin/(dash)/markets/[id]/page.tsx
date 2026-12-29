import { saveBackdrop, saveGeometry, saveProduct } from "@/app/actions/admin";
import { loadBoard } from "@/lib/booking/service";
import { formatInches, formatMoney } from "@/lib/format";
import { derivedSizes, explainGeometry, parseSlotConfig } from "@/lib/layout/geometry";
import { getSite } from "@/lib/tenancy/get-site";
import { notFound } from "next/navigation";

export default async function MarketAdmin({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const site = await getSite();
  if (site.type === "unknown") return null;
  const { id } = await params;
  const error = (await searchParams).error;
  const board = await loadBoard(site.tenant.id);
  const market = board.markets.find((item) => item.id === id);
  if (!market) notFound();
  const config = parseSlotConfig(market.slotConfig);
  const geometry = explainGeometry(config);
  const sizes = derivedSizes(config);
  return (
    <div>
      <h1 className="font-serif text-4xl">{market.name}</h1>
      {error === "backdrop" ? <p className="mt-2 text-sm text-red-800">Use a site path such as /backdrops/old-town.jpg or a full https:// image link.</p> : null}
      <form action={saveBackdrop} className="mt-4 grid max-w-lg gap-2 rounded-2xl bg-white p-4">
        <input type="hidden" name="marketId" value={market.id} />
        <label className="text-sm">Home page backdrop photo
          <input name="backdropUrl" defaultValue={market.backdropUrl} placeholder="/backdrops/old-town.jpg" className="mt-1 block h-10 w-full rounded border px-2" />
        </label>
        <label className="text-sm">Photo credit (if the license requires one)
          <input name="backdropCredit" defaultValue={market.backdropCredit} placeholder="Photo: Name, CC BY 4.0, via Wikimedia Commons" className="mt-1 block h-10 w-full rounded border px-2" />
        </label>
        <p className="text-xs text-[#5c564e]">A wide local photo shown faded behind the market&apos;s home page. Leave empty for a plain page.</p>
        <button className="text-left text-sm font-semibold" type="submit">Save backdrop</button>
      </form>
      {error && error !== "backdrop" ? <p className="mt-2 text-sm text-red-800">Could not save. Check that the grid fits the card and the price is above the deposit. Geometry is locked while ads are held or paid.</p> : null}
      <p className="mt-3 max-w-2xl text-sm">{geometry.formula}</p>
      <p className="text-sm">{geometry.halfFormula}</p>
      <p className="text-sm text-[#5c564e]">Computed double: {formatInches(sizes.double.widthIn)} × {formatInches(sizes.double.heightIn)}. Computed half: {formatInches(sizes.half.widthIn)} × {formatInches(sizes.half.heightIn)}.</p>
      <form action={saveGeometry} className="mt-4 grid max-w-lg grid-cols-2 gap-2 rounded-2xl bg-white p-4">
        <input type="hidden" name="marketId" value={market.id} />
        <label className="text-sm">Cell width<input name="slotWidthIn" defaultValue={config.slotWidthIn} className="mt-1 block h-10 w-full rounded border px-2" /></label>
        <label className="text-sm">Cell height<input name="slotHeightIn" defaultValue={config.slotHeightIn} className="mt-1 block h-10 w-full rounded border px-2" /></label>
        <label className="text-sm">Gutter<input name="gutterIn" defaultValue={config.gutterIn} className="mt-1 block h-10 w-full rounded border px-2" /></label>
        <label className="text-sm">Header<input name="headerHeightIn" defaultValue={config.headerHeightIn} className="mt-1 block h-10 w-full rounded border px-2" /></label>
        <label className="text-sm">Columns<input name="cols" defaultValue={config.cols} className="mt-1 block h-10 w-full rounded border px-2" /></label>
        <label className="text-sm">Rows<input name="rows" defaultValue={config.rows} className="mt-1 block h-10 w-full rounded border px-2" /></label>
        <button className="col-span-2 text-left text-sm font-semibold" type="submit">Save cell size</button>
      </form>
      <div className="mt-6 grid gap-3">
        {market.products.map((product) => (
          <form key={product.id} action={saveProduct} className="grid gap-2 rounded-2xl bg-white p-4 md:grid-cols-4">
            <input type="hidden" name="id" value={product.id} />
            <input type="hidden" name="marketId" value={market.id} />
            <p className="font-semibold">{product.name}<span className="block text-xs font-normal">{formatInches(product.widthIn)} × {formatInches(product.heightIn)}</span></p>
            <label className="text-sm">Price $<input name="price" defaultValue={(product.priceCents / 100).toFixed(0)} className="mt-1 block h-10 w-full rounded border px-2" /></label>
            <label className="text-sm">Categories<input name="categoryCount" type="number" min={1} defaultValue={product.categoryCount} className="mt-1 block h-10 w-full rounded border px-2" /></label>
            <label className="text-sm">Active<input name="active" type="checkbox" defaultChecked={product.active} className="ml-2" /></label>
            <button className="text-left text-sm font-semibold" type="submit">Save {formatMoney(product.priceCents)}</button>
          </form>
        ))}
      </div>
    </div>
  );
}
