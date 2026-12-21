import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split(".").map((n) => Number(n));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
  const [a = 0, b = 0] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // Link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // Carrier-grade NAT
  if (a >= 224) return true; // Multicast & reserved
  return false;
}

function isPrivateIpv6(ip: string): boolean {
  const lower = ip.toLowerCase();
  if (lower === "::" || lower === "::1") return true;
  if (lower.startsWith("fc") || lower.startsWith("fd")) return true; // Unique local
  if (
    lower.startsWith("fe80:") ||
    lower.startsWith("fe9") ||
    lower.startsWith("fea") ||
    lower.startsWith("feb")
  ) {
    return true; // Link-local
  }
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(lower);
  if (mapped?.[1]) return isPrivateIpv4(mapped[1]);
  return false;
}

export function isBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/\.$/, "");
  if (
    lower === "localhost" ||
    lower.endsWith(".localhost") ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal") ||
    lower === "metadata.google.internal"
  ) {
    return true;
  }
  const ipKind = isIP(lower);
  if (ipKind === 4) return isPrivateIpv4(lower);
  if (ipKind === 6) return isPrivateIpv6(lower);
  return false;
}

/** Validates an outbound URL (webhooks / media fetches) to block loopback, private, and metadata targets. */
export async function validateExternalUrl(
  rawUrl: string,
  options: { requireHttps?: boolean; skipDns?: boolean } = {},
): Promise<{ ok: true; url: URL } | { ok: false; reason: string }> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, reason: "Invalid URL format." };
  }
  if (options.requireHttps) {
    if (parsed.protocol !== "https:") {
      return { ok: false, reason: "Destination URL must use HTTPS." };
    }
  } else if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { ok: false, reason: "Only HTTP and HTTPS URLs are allowed." };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, reason: "URLs must not embed credentials." };
  }
  const host = parsed.hostname.replace(/^\[|\]$/g, "");
  if (isBlockedHostname(host)) {
    return { ok: false, reason: "Private, loopback, and internal network hosts are blocked." };
  }
  if (!options.skipDns && isIP(host) === 0) {
    try {
      const addresses = await lookup(host, { all: true, verbatim: true });
      if (addresses.length === 0) {
        return { ok: false, reason: "Could not resolve destination host." };
      }
      for (const addr of addresses) {
        if (addr.family === 4 && isPrivateIpv4(addr.address)) {
          return { ok: false, reason: "Destination resolves to a private IP address." };
        }
        if (addr.family === 6 && isPrivateIpv6(addr.address)) {
          return { ok: false, reason: "Destination resolves to a private IPv6 address." };
        }
      }
    } catch {
      return { ok: false, reason: "Could not resolve destination host." };
    }
  }
  return { ok: true, url: parsed };
}
