import { SOCIAL_SIZES } from "@/lib/creative/render";

export type SocialPlatform = "facebook" | "instagram" | "tiktok" | "linkedin";

const BY_PLATFORM: Record<SocialPlatform, string[]> = {
  facebook: ["feed-square", "link"],
  instagram: ["feed-square", "feed-portrait"],
  tiktok: ["story"],
  linkedin: ["link"],
};

export function platformsFromUrls(input: { facebookUrl: string; instagramUrl: string; tiktokUrl: string; linkedinUrl: string }) {
  const platforms: SocialPlatform[] = [];
  if (input.facebookUrl.trim()) platforms.push("facebook");
  if (input.instagramUrl.trim()) platforms.push("instagram");
  if (input.tiktokUrl.trim()) platforms.push("tiktok");
  if (input.linkedinUrl.trim()) platforms.push("linkedin");
  return platforms;
}

export function platformLabel(platform: SocialPlatform) {
  if (platform === "facebook") return "Facebook";
  if (platform === "instagram") return "Instagram";
  if (platform === "tiktok") return "TikTok";
  return "LinkedIn";
}

export function sizesForPlatforms(platforms: SocialPlatform[]) {
  const ids = new Set(platforms.flatMap((platform) => BY_PLATFORM[platform]));
  return SOCIAL_SIZES.filter((size) => ids.has(size.id));
}

export function postingSchedule(input: { monthLabel: string; platforms: SocialPlatform[] }) {
  const names = input.platforms.map(platformLabel).join(", ");
  return [
    `${input.monthLabel} posting schedule${names ? ` for ${names}` : ""}.`,
    "Drop week: publish the feed image the day the postcard arrives, with the same offer as the ad.",
    "The next week: a story, Reel, or TikTok if that page was provided.",
    "The week after that: one reminder that repeats the offer and the postcard link.",
  ].join("\n");
}
