import { useNavigate } from "@tanstack/react-router";
import {
  Briefcase,
  Building2,
  Code2,
  MessagesSquare,
  Search,
  Settings,
  Sprout,
} from "lucide-react";
import { useEffect, useState } from "react";

import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

const WORKSPACE_ITEMS = [
  {
    to: "/inbox",
    label: "Conversations",
    hint: "Shared inbox, AI drafts & notes",
    icon: MessagesSquare,
  },
  { to: "/agent", label: "AI Agent", hint: "Modes, visual rules & live playground", icon: Sprout },
  {
    to: "/commerce",
    label: "Business",
    hint: "Profile, catalog, orders, customers & FAQs",
    icon: Building2,
  },
  { to: "/developers", label: "Developers", hint: "API keys, webhooks, OTP & logs", icon: Code2 },
  { to: "/settings", label: "Settings", hint: "WhatsApp link, team & account", icon: Settings },
] as const;

export function QuickSwitcher({
  collapsed = false,
  isServices = false,
}: {
  collapsed?: boolean;
  isServices?: boolean;
}) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const go = (to: (typeof WORKSPACE_ITEMS)[number]["to"]) => {
    setOpen(false);
    void navigate({ to });
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Quick switch workspace"
        title="Quick jump (⌘K)"
        className={
          collapsed
            ? "mx-auto flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-foreground"
            : "mx-3 mt-3 flex w-[calc(100%-1.5rem)] shrink-0 cursor-pointer items-center justify-between gap-2 rounded-lg border border-sidebar-border bg-background/80 px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:border-foreground/20 hover:text-foreground"
        }
      >
        <span className="flex items-center gap-2 truncate">
          <Search className="size-3.5 shrink-0" />
          {!collapsed && <span>Jump to…</span>}
        </span>
        {!collapsed && (
          <kbd className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
            ⌘K
          </kbd>
        )}
      </button>

      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder="Jump to Inbox, AI Agent, Commerce, Developers…" />
        <CommandList>
          <CommandEmpty>No workspace found.</CommandEmpty>
          <CommandGroup heading="Workspaces">
            {WORKSPACE_ITEMS.map((item) => {
              const Icon = item.to === "/commerce" && isServices ? Briefcase : item.icon;
              return (
                <CommandItem
                  key={item.to}
                  value={`${item.label} ${item.hint}`}
                  onSelect={() => go(item.to)}
                  className="flex cursor-pointer items-center gap-3 py-2.5"
                >
                  <Icon className="size-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-foreground">{item.label}</p>
                    <p className="truncate text-xs text-muted-foreground">{item.hint}</p>
                  </div>
                </CommandItem>
              );
            })}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  );
}
