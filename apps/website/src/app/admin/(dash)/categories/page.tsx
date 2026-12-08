import { addCategory, reviewCategoryRequest, saveCategory } from "@/app/actions/admin";
import { withTenant } from "@/lib/db";
import { rankCategories } from "@/lib/categories/availability";
import { getSite } from "@/lib/tenancy/get-site";

export const metadata = { title: "Categories" };

export default async function CategoriesPage() {
  const site = await getSite();
  if (site.type === "unknown") return null;
  const [categories, conflicts, requests] = await withTenant(site.tenant.id, (tx) =>
    Promise.all([
      tx.category.findMany({ where: { tenantId: site.tenant.id } }),
      tx.categoryConflict.findMany({ where: { tenantId: site.tenant.id } }),
      tx.categoryRequest.findMany({ where: { tenantId: site.tenant.id, status: "PENDING" }, orderBy: { createdAt: "desc" } }),
    ]),
  );
  const ranked = rankCategories(categories);
  return (
    <div>
      <h1 className="font-serif text-4xl">Categories</h1>
      <p className="mt-2 max-w-2xl text-sm text-[#5c564e]">Lifetime value sets the public order. A higher score is listed first. Inactive categories stay off Availability and booking. A conflict blocks the other specialty when one of them is claimed.</p>
      {requests.length ? (
        <section className="mt-6">
          <h2 className="font-serif text-2xl">Requests waiting</h2>
          <ul className="mt-3 grid gap-2">
            {requests.map((request) => (
              <li key={request.id} className="rounded-xl bg-white p-3 text-sm">
                <p className="font-semibold">{request.categoryName}</p>
                <p>{request.businessName} · {request.email}</p>
                <form action={reviewCategoryRequest} className="mt-2 flex gap-2">
                  <input type="hidden" name="id" value={request.id} />
                  <button name="decision" value="approve" className="font-semibold" type="submit">Approve and add</button>
                  <button name="decision" value="decline" className="text-[#5c564e]" type="submit">Decline</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <form action={addCategory} className="mt-6 grid gap-2 rounded-2xl bg-white p-4 md:grid-cols-4">
        <input name="name" required placeholder="New category" className="rounded-lg border px-3 py-2" />
        <input name="groupName" placeholder="Group" className="rounded-lg border px-3 py-2" />
        <input name="ltvScore" type="number" defaultValue={0} aria-label="LTV score" className="rounded-lg border px-3 py-2" />
        <button className="rounded-full bg-[#1c1915] px-4 py-2 text-sm font-semibold text-white" type="submit">Add category</button>
      </form>
      <div className="mt-6 grid gap-3">
        {ranked.map((category) => {
          const selected = new Set(conflicts.flatMap((link) => link.categoryId === category.id ? [link.otherId] : link.otherId === category.id ? [link.categoryId] : []));
          return (
            <form key={category.id} action={saveCategory} className="grid gap-2 rounded-2xl bg-white p-4">
              <input type="hidden" name="id" value={category.id} />
              <div className="grid gap-2 md:grid-cols-4">
                <input name="name" defaultValue={category.name} aria-label="Name" className="rounded-lg border px-3 py-2" />
                <input name="groupName" defaultValue={category.groupName} aria-label="Group" className="rounded-lg border px-3 py-2" />
                <input name="ltvScore" type="number" defaultValue={category.ltvScore} aria-label="LTV score" className="rounded-lg border px-3 py-2" />
                <input name="sortOrder" type="number" defaultValue={category.sortOrder} aria-label="Sort order" className="rounded-lg border px-3 py-2" />
              </div>
              <input name="description" defaultValue={category.description} aria-label="Description" className="rounded-lg border px-3 py-2" />
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={category.active} /> Active</label>
              <label className="text-sm">
                Conflicts with
                <select name="conflict" multiple defaultValue={[...selected]} className="mt-1 h-24 w-full rounded-lg border px-2">
                  {ranked.filter((item) => item.id !== category.id).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </label>
              <button className="justify-self-start text-sm font-semibold" type="submit">Save</button>
            </form>
          );
        })}
      </div>
    </div>
  );
}