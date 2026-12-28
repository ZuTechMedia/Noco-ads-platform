import { afterAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db";
import { DEFAULT_SLOT_CONFIG } from "@/lib/layout/geometry";
import { completePayment, reserveCategory, startFollowupPayment } from "@/lib/booking/service";
import { readCheckoutSession } from "@/lib/payments/checkout";
import { recordEvent } from "@/lib/tracking/record";
import { aggregateEvents } from "@/lib/tracking/stats";
import { denverNoon } from "@/lib/format";

const admin = new PrismaClient({ datasourceUrl: process.env.MIGRATE_URL });

describe("reservation exclusivity, webhooks, and tracking", () => {
  let tenantId = "";
  let marketId = "";
  let issueId = "";
  const categoryIds: Record<string, string> = {};

  afterAll(async () => {
    if (tenantId) {
    await admin.placementCategory.deleteMany({ where: { tenantId } });
    await admin.tenant.delete({ where: { id: tenantId } });
  }
    await admin.$disconnect();
    await prisma.$disconnect();
  });

  it("books one category at a time, applies deposit and balance, and records events", async () => {
    const tenant = await admin.tenant.create({
      data: {
        slug: `test-${Date.now()}`,
        name: "Test Mailer",
        legalName: "Test Mailer",
        hubDomain: `test-${Date.now()}.example`,
        tagline: "Test",
        description: "Test",
        regionLabel: "Test",
        primaryColor: "#123456",
        deepColor: "#012345",
        accentColor: "#abcdef",
        paperColor: "#ffffff",
        inkColor: "#111111",
        mutedColor: "#666666",
        italicColor: "#dddddd",
        statColor: "#000000",
        depositCents: 5000,
        breakEvenSlots: 9,
      },
    });
    tenantId = tenant.id;
    const market = await admin.market.create({
      data: {
        tenantId,
        slug: "test-market",
        name: "Test Market",
        domain: `market-${Date.now()}.example`,
        status: "ACTIVE",
        themeKey: "hub",
        tagline: "Test",
        description: "Test",
        city: "Fort Collins",
        primaryColor: "#123456",
        deepColor: "#012345",
        accentColor: "#abcdef",
        paperColor: "#ffffff",
        inkColor: "#111111",
        mutedColor: "#666666",
        italicColor: "#dddddd",
        statColor: "#000000",
        zips: ["80521"],
        carrierRoutes: { verified: false, note: "test", routes: [] },
        householdCount: 10000,
        householdNote: "test",
        slotConfig: DEFAULT_SLOT_CONFIG,
      },
    });
    marketId = market.id;
    for (const [index, slug] of ["plumbing", "hvac", "roofing", "salon"].entries()) {
      const category = await admin.category.create({
        data: { tenantId, slug: `${slug}-${tenantId.slice(-4)}`, name: slug, description: slug, sortOrder: index },
      });
      categoryIds[slug] = category.id;
      await admin.marketCategory.create({
        data: { tenantId, marketId, categoryId: category.id, enabled: true, sortOrder: index },
      });
    }
    await admin.adProduct.createMany({
      data: [
        { tenantId, marketId, key: "standard", name: "Standard", priceCents: 60000, categoryCount: 1, cellSpan: 1, split: "FULL", widthIn: 2.8, heightIn: 3.8, sortOrder: 1 },
        { tenantId, marketId, key: "half", name: "Half", priceCents: 37500, categoryCount: 1, cellSpan: 1, split: "HALF", widthIn: 2.8, heightIn: 1.9, sortOrder: 2 },
        { tenantId, marketId, key: "double", name: "Double", priceCents: 115000, categoryCount: 2, cellSpan: 2, split: "FULL", widthIn: 5.7, heightIn: 3.8, sortOrder: 3 },
      ],
    });
    const issue = await admin.issue.create({
      data: {
        tenantId,
        marketId,
        year: 2027,
        month: 3,
        status: "OPEN",
        printDeadline: denverNoon(2027, 3, 20),
        dropDate: denverNoon(2027, 4, 7),
      },
    });
    issueId = issue.id;

    const [first, second] = await Promise.all([
      reserveCategory({
        tenantId,
        marketId,
        issueId,
        productKey: "standard",
        categoryIds: [categoryIds.plumbing],
        businessName: "Alpha Plumbing",
        contactName: "A",
        email: `alpha-${tenantId}@example.com`,
        phone: "970-555-0101",
      }),
      reserveCategory({
        tenantId,
        marketId,
        issueId,
        productKey: "standard",
        categoryIds: [categoryIds.plumbing],
        businessName: "Beta Plumbing",
        contactName: "B",
        email: `beta-${tenantId}@example.com`,
        phone: "970-555-0102",
      }),
    ]);
    const wins = [first, second].filter((result) => result.ok);
    expect(wins).toHaveLength(1);
    expect([first, second].some((result) => !result.ok && result.reason === "category_taken")).toBe(true);

    const hidden = await prisma.placement.findMany({ where: { tenantId } });
    expect(hidden).toHaveLength(0);

    const halfA = await reserveCategory({
      tenantId,
      marketId,
      issueId,
      productKey: "half",
      categoryIds: [categoryIds.salon],
      businessName: "North Salon",
      contactName: "N",
      email: `salon-a-${tenantId}@example.com`,
      phone: "970-555-0103",
    });
    const halfB = await reserveCategory({
      tenantId,
      marketId,
      issueId,
      productKey: "half",
      categoryIds: [categoryIds.hvac],
      businessName: "South Heat",
      contactName: "S",
      email: `hvac-${tenantId}@example.com`,
      phone: "970-555-0104",
    });
    expect(halfA.ok && halfB.ok).toBe(true);
    if (halfA.ok && halfB.ok) {
      const cells = await admin.occupancy.findMany({
        where: { placementId: { in: [halfA.placementId, halfB.placementId] } },
      });
      expect(cells.map((cell) => cell.part).sort()).toEqual(["BOTTOM", "TOP"]);
      expect(new Set(cells.map((cell) => `${cell.side}:${cell.col}:${cell.row}`)).size).toBe(1);
    }

    const doubled = await reserveCategory({
      tenantId,
      marketId,
      issueId,
      productKey: "double",
      categoryIds: [categoryIds.roofing, categoryIds.plumbing],
      businessName: "Should fail",
      contactName: "X",
      email: `double-${tenantId}@example.com`,
      phone: "970-555-0105",
    });
    expect(doubled.ok).toBe(false);

    const openDouble = await reserveCategory({
      tenantId,
      marketId,
      issueId,
      productKey: "double",
      categoryIds: [categoryIds.roofing, categoryIds.salon],
      businessName: "Also taken salon",
      contactName: "Y",
      email: `double2-${tenantId}@example.com`,
      phone: "970-555-0106",
    });
    expect(openDouble.ok).toBe(false);

    if (!wins[0]?.ok) throw new Error("expected a winning reservation");
    const deposit = await completePayment({ tenantId, paymentId: wins[0].paymentId, outcome: "completed" });
    expect(deposit.ok).toBe(true);
    const held = await admin.placement.findUnique({ where: { id: wins[0].placementId }, include: { trackingLink: true } });
    expect(held?.status).toBe("HELD");
    expect(held?.depositPaid).toBe(true);
    expect(held?.trackingLink?.code).toBeTruthy();
    const onboarding = await admin.onboarding.findUnique({ where: { placementId: wins[0].placementId } });
    expect(onboarding?.status).toBe("DRAFT");
    const invite = await admin.emailMessage.findFirst({ where: { tenantId, kind: "ONBOARDING" } });
    expect(invite?.subject).toContain("Onboarding");

    const balance = await startFollowupPayment(tenantId, wins[0].placementId, "BALANCE");
    expect(balance.ok && balance.amountCents).toBe(55000);
    if (balance.ok) {
      const mapped = readCheckoutSession({
        type: "checkout.session.completed",
        data: {
          object: {
            id: "cs_test",
            metadata: { paymentId: balance.paymentId, tenantId },
            payment_intent: "pi_test",
            payment_status: "paid",
          },
        },
      });
      expect(mapped?.outcome).toBe("completed");
      await completePayment({
        tenantId,
        paymentId: balance.paymentId,
        outcome: "completed",
        stripeCheckoutSessionId: "cs_test",
        stripePaymentIntentId: "pi_test",
      });
    }
    const paid = await admin.placement.findUnique({ where: { id: wins[0].placementId } });
    expect(paid?.status).toBe("PAID");
    expect(paid?.balancePaid).toBe(true);

    const code = held?.trackingLink?.code;
    if (!code) throw new Error("missing tracking code");
    await recordEvent(tenantId, code, "SCAN");
    await recordEvent(tenantId, code, "PAGE_VIEW");
    await recordEvent(tenantId, code, "CALL_CLICK");
    const events = await admin.trackingEvent.findMany({ where: { tenantId } });
    const stats = aggregateEvents(
      events.map((event) => ({ type: event.type, occurredAt: event.occurredAt })),
      [new Intl.DateTimeFormat("en-CA", { timeZone: "America/Denver", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date())],
    );
    expect(stats.scans).toBe(1);
    expect(stats.views).toBe(1);
    expect(stats.calls).toBe(1);
  });
});
