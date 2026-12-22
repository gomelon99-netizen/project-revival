export const ALLOWED_WORKSPACES = [
  "/inbox",
  "/commerce",
  "/developers",
  "/agent",
  "/business",
  "/settings",
] as const;

export type WorkspaceRoute = (typeof ALLOWED_WORKSPACES)[number];

const LAST_WORKSPACE_KEY = "relay:last-workspace";

export function isWorkspaceRoute(value: unknown): value is WorkspaceRoute {
  return typeof value === "string" && (ALLOWED_WORKSPACES as readonly string[]).includes(value);
}

/** Validates an internal redirect target against the app's known workspace routes. */
export function sanitizeRedirectTarget(raw: unknown): WorkspaceRoute {
  if (typeof raw !== "string") return "/inbox";
  const path = raw.split("?")[0]?.split("#")[0]?.trim() ?? "";
  if (isWorkspaceRoute(path)) return path;
  for (const allowed of ALLOWED_WORKSPACES) {
    if (path.startsWith(`${allowed}/`)) return allowed;
  }
  return "/inbox";
}

/** Allows redirecting back to a workspace route or a safe /invite?token=... URL after auth. */
export function sanitizePostAuthRedirect(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return null;
  if (trimmed.startsWith("/invite?token=")) {
    const query = trimmed.slice("/invite?".length);
    const params = new URLSearchParams(query);
    const token = params.get("token")?.trim() ?? "";
    if (/^[a-zA-Z0-9_-]{16,200}$/.test(token)) {
      return `/invite?token=${encodeURIComponent(token)}`;
    }
    return null;
  }
  const route = sanitizeRedirectTarget(trimmed);
  return route;
}

export function saveLastWorkspace(pathname: string): void {
  if (typeof window === "undefined") return;
  const normalized = sanitizeRedirectTarget(pathname);
  if (!ALLOWED_WORKSPACES.some((route) => pathname === route || pathname.startsWith(`${route}/`))) {
    return;
  }
  try {
    window.localStorage.setItem(LAST_WORKSPACE_KEY, normalized);
  } catch {
    // Ignore storage quota/privacy mode failures.
  }
}

export function readLastWorkspace(): WorkspaceRoute {
  if (typeof window === "undefined") return "/inbox";
  try {
    const raw = window.localStorage.getItem(LAST_WORKSPACE_KEY);
    return isWorkspaceRoute(raw) ? raw : "/inbox";
  } catch {
    return "/inbox";
  }
}
