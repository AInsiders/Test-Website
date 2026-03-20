const IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
]);

async function timedFetch(
  url: string,
  init: RequestInit,
  ms: number,
): Promise<Response> {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(t);
  }
}

export async function validateImageUrl(url: string): Promise<boolean> {
  if (!url || !/^https?:\/\//i.test(url)) return false;
  try {
    const res = await timedFetch(
      url,
      {
        method: "HEAD",
        redirect: "follow",
        headers: { Accept: "image/*" },
      },
      4500,
    );
    if (res.ok) {
      const ct = (res.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
      if (IMAGE_TYPES.has(ct)) return true;
    }
    const res2 = await timedFetch(
      url,
      {
        method: "GET",
        redirect: "follow",
        headers: { Accept: "image/*", Range: "bytes=0-1024" },
      },
      4500,
    );
    const ct2 = (res2.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    return res2.ok && IMAGE_TYPES.has(ct2);
  } catch {
    return false;
  }
}
