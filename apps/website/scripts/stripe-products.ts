import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import Stripe from "stripe";

const key = process.env.STRIPE_SECRET_KEY;
if (!key) {
  console.error("Set STRIPE_SECRET_KEY. This script creates one product per market size from the database prices.");
  process.exit(1);
}

const stripe = new Stripe(key);
const db = new PrismaClient({ datasourceUrl: process.env.MIGRATE_URL });

async function main() {
  const products = await db.adProduct.findMany({ where: { active: true }, include: { market: true }, orderBy: [{ market: { sortOrder: "asc" } }, { sortOrder: "asc" }] });
  for (const product of products) {
    const found = await stripe.products.search({
      query: `active:'true' AND metadata['marketId']:'${product.marketId}' AND metadata['sizeKey']:'${product.key}'`,
      limit: 1,
    });
    const stripeProduct = found.data[0] ?? await stripe.products.create({
      name: `${product.market.name} ${product.name}`,
      metadata: { tenantId: product.tenantId, marketId: product.marketId, sizeKey: product.key },
    });
    const prices = await stripe.prices.list({ product: stripeProduct.id, active: true, limit: 100 });
    const once = prices.data.find((price) => price.currency === "usd" && price.unit_amount === product.priceCents && !price.recurring)
      ?? await stripe.prices.create({ product: stripeProduct.id, currency: "usd", unit_amount: product.priceCents });
    const recurring = prices.data.find((price) => price.currency === "usd" && price.unit_amount === product.priceCents && price.recurring?.interval === "month")
      ?? await stripe.prices.create({ product: stripeProduct.id, currency: "usd", unit_amount: product.priceCents, recurring: { interval: "month" } });
    await db.adProduct.update({
      where: { id: product.id },
      data: { stripeProductId: stripeProduct.id, stripePriceId: once.id, stripeRecurringPriceId: recurring.id },
    });
    console.log(`${product.market.name} ${product.key}: ${once.id} / ${recurring.id}`);
  }
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
