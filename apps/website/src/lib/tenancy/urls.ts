export function crossSiteHref(dev: boolean, domain: string, path = "/") {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  if (!domain) return normalized;
  if (dev) {
    const [pathname, query = ""] = normalized.split("?");
    const params = new URLSearchParams(query);
    params.set("host", domain);
    const search = params.toString();
    return search ? `${pathname}?${search}` : `${pathname}?host=${domain}`;
  }
  return `https://${domain}${normalized}`;
}

export function sameSitePath(path: string) {
  return path.startsWith("/") ? path : `/${path}`;
}
