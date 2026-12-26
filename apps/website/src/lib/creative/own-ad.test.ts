import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { colorsFromHtml, colorsFromImage, mergeBrandColors } from "@/lib/creative/brand-research";
import { fitOwnAd, printPixels, reviewOwnAd } from "@/lib/creative/own-ad";

describe("brand research and own ads", () => {
  it("pulls brand colors from page markup and from a logo", async () => {
    expect(colorsFromHtml(`<style>body{color:#1f4e79} .btn{background:rgb(196, 92, 38)}</style>`)).toEqual(["#1f4e79", "#c45c26"]);
    const logo = await sharp({ create: { width: 40, height: 40, channels: 3, background: "#1f4e79" } }).png().toBuffer();
    expect((await colorsFromImage(logo))[0]).toBe("#205080");
    expect(mergeBrandColors(["#1f4e79"], ["#1f4e79", "#c45c26"])).toEqual(["#1f4e79", "#c45c26"]);
  });

  it("fits an uploaded ad to the print slot and warns when the file is soft", async () => {
    const small = await sharp({ create: { width: 200, height: 200, channels: 3, background: "#1f4e79" } }).png().toBuffer();
    const review = await reviewOwnAd(small, 2.8, 3.8);
    expect(review.targetWidth).toBe(printPixels(2.8, 3.8).width);
    expect(review.suggestions.join(" ")).toMatch(/soft/);
    const fitted = await fitOwnAd(small, 2.8, 3.8, "#f5f7fb");
    const meta = await sharp(fitted.png).metadata();
    expect(meta.width).toBe(fitted.width);
    expect(meta.height).toBe(fitted.height);
  });
});
