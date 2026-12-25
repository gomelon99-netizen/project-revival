import { Link, useRouterState } from "@tanstack/react-router";
import { LayoutDashboard, LogOut, Menu, Settings } from "lucide-react";
import { useEffect, useState } from "react";

import { LogoMark } from "@/components/logo";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useSignOut } from "@/hooks/use-sign-out";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

type HeaderRoute =
  "/how-it-works" | "/features" | "/modes" | "/shared-inbox" | "/store" | "/developer";

const NAV_LINKS: { to: HeaderRoute; label: string }[] = [
  { to: "/how-it-works", label: "How it works" },
  { to: "/features", label: "Features" },
  { to: "/modes", label: "Modes" },
  { to: "/shared-inbox", label: "Inbox" },
  { to: "/store", label: "Commerce" },
  { to: "/developer", label: "Developer" },
];

const SUPPORT_SIDEBAR_LINKS: {
  to: "/how-it-works" | "/help" | "/security" | "/privacy" | "/terms";
  label: string;
}[] = [
  { to: "/how-it-works", label: "Linking guide" },
  { to: "/help", label: "Help & FAQ" },
  { to: "/security", label: "Security" },
  { to: "/privacy", label: "Privacy policy" },
  { to: "/terms", label: "Terms of service" },
];

export function SiteHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const signOut = useSignOut();

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    let cancelled = false;
    void supabase.auth.getSession().then(({ data }) => {
      if (!cancelled) {
        setSessionEmail(data.session?.user?.email ?? null);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevHtmlOverscroll = html.style.overscrollBehavior;
    const prevBodyOverflow = body.style.overflow;

    html.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
    body.style.overflow = "hidden";

    const onResize = () => {
      if (window.innerWidth >= 1024) setMobileOpen(false);
    };
    window.addEventListener("resize", onResize);
    return () => {
      html.style.overflow = prevHtmlOverflow;
      html.style.overscrollBehavior = prevHtmlOverscroll;
      body.style.overflow = prevBodyOverflow;
      window.removeEventListener("resize", onResize);
    };
  }, [mobileOpen]);

  const accountInitial = sessionEmail?.trim().charAt(0).toUpperCase() || "A";

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full min-w-0 max-w-6xl items-center justify-between gap-3 px-4 sm:gap-4 sm:px-8">
        <Link
          to="/"
          aria-label="relay home"
          onClick={() => setMobileOpen(false)}
          className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap"
        >
          <LogoMark className="size-7" />
          <span className="font-script text-[1.45rem] leading-none text-foreground">Relay</span>
        </Link>

        <nav aria-label="Primary" className="hidden items-center lg:flex lg:gap-5 xl:gap-7">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                "whitespace-nowrap text-[14px] font-medium transition-colors hover:text-foreground",
                pathname === item.to ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden shrink-0 items-center gap-2.5 lg:flex">
          {sessionEmail ? (
            <>
              <Button
                asChild
                size="sm"
                className="h-9 whitespace-nowrap rounded-full bg-foreground px-4 text-[13.5px] font-medium text-background hover:bg-foreground/90"
              >
                <Link to="/inbox">Dashboard</Link>
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label="User account"
                    title={sessionEmail}
                    className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full border border-border bg-secondary text-xs font-semibold text-foreground transition-colors hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {accountInitial}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="font-normal">
                    <p className="text-[11px] text-muted-foreground">Signed in as</p>
                    <p className="truncate text-xs font-medium text-foreground">{sessionEmail}</p>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link to="/inbox" className="cursor-pointer">
                      <LayoutDashboard className="size-4" />
                      <span>Dashboard</span>
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/settings" className="cursor-pointer">
                      <Settings className="size-4" />
                      <span>Settings</span>
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onSelect={() => void signOut()}
                    className="cursor-pointer text-destructive focus:text-destructive"
                  >
                    <LogOut className="size-4" />
                    <span>Sign out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            <>
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="h-9 whitespace-nowrap rounded-full px-4 text-[13.5px] font-medium text-muted-foreground hover:text-foreground"
              >
                <Link to="/auth" search={{ mode: "sign-in" }}>
                  Sign in
                </Link>
              </Button>
              <Button
                asChild
                size="sm"
                className="h-9 whitespace-nowrap rounded-full bg-foreground px-5 text-[13.5px] font-medium text-background hover:bg-foreground/90"
              >
                <Link to="/auth" search={{ mode: "sign-up" }}>
                  Get started
                </Link>
              </Button>
            </>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2 lg:hidden">
          {sessionEmail ? (
            <Button
              asChild
              size="sm"
              className="hidden h-9 whitespace-nowrap rounded-full bg-foreground px-4 text-[13px] font-medium text-background hover:bg-foreground/90 sm:inline-flex"
            >
              <Link to="/inbox">Dashboard</Link>
            </Button>
          ) : (
            <>
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="hidden h-9 whitespace-nowrap rounded-full px-3.5 text-[13px] font-medium text-muted-foreground hover:text-foreground sm:inline-flex"
              >
                <Link to="/auth" search={{ mode: "sign-in" }}>
                  Sign in
                </Link>
              </Button>
              <Button
                asChild
                size="sm"
                className="hidden h-9 whitespace-nowrap rounded-full bg-foreground px-4 text-[13px] font-medium text-background hover:bg-foreground/90 sm:inline-flex"
              >
                <Link to="/auth" search={{ mode: "sign-up" }}>
                  Get started
                </Link>
              </Button>
            </>
          )}

          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <button
                type="button"
                className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full border border-border bg-background text-foreground transition-colors hover:border-foreground/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="Open menu"
                aria-expanded={mobileOpen}
              >
                <Menu className="size-5" />
              </button>
            </SheetTrigger>

            <SheetContent
              side="right"
              className="flex w-[min(21rem,86vw)] max-w-[21rem] flex-col gap-0 overflow-hidden overscroll-none border-l border-border bg-background p-0 shadow-2xl"
            >
              <SheetHeader className="shrink-0 border-b border-border px-5 py-4 pr-12 text-left">
                <SheetTitle asChild>
                  <SheetClose asChild>
                    <Link
                      to="/"
                      aria-label="relay home"
                      className="inline-flex w-fit items-center gap-2 whitespace-nowrap"
                    >
                      <LogoMark className="size-6" />
                      <span className="font-script text-[1.35rem] leading-none text-foreground">
                        Relay
                      </span>
                    </Link>
                  </SheetClose>
                </SheetTitle>
                <SheetDescription className="sr-only">Site navigation menu</SheetDescription>
              </SheetHeader>

              <div className="shrink-0 space-y-2.5 border-b border-border bg-secondary/35 px-4 py-4">
                {sessionEmail ? (
                  <>
                    <div className="px-1">
                      <p className="text-[11px] text-muted-foreground">Signed in as</p>
                      <p className="truncate text-xs font-medium text-foreground">{sessionEmail}</p>
                    </div>
                    <SheetClose asChild>
                      <Button
                        asChild
                        size="sm"
                        className="h-10 w-full rounded-full bg-foreground text-background hover:bg-foreground/90"
                      >
                        <Link to="/inbox">Dashboard</Link>
                      </Button>
                    </SheetClose>
                    <div className="grid grid-cols-2 gap-2">
                      <SheetClose asChild>
                        <Button asChild variant="outline" size="sm" className="h-9 rounded-full">
                          <Link to="/settings">Settings</Link>
                        </Button>
                      </SheetClose>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-9 rounded-full text-destructive hover:text-destructive"
                        onClick={() => {
                          setMobileOpen(false);
                          void signOut();
                        }}
                      >
                        Sign out
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="space-y-2">
                    <SheetClose asChild>
                      <Button
                        asChild
                        size="sm"
                        className="h-10 w-full rounded-full bg-foreground text-background hover:bg-foreground/90"
                      >
                        <Link to="/auth" search={{ mode: "sign-up" }}>
                          Get started
                        </Link>
                      </Button>
                    </SheetClose>
                    <SheetClose asChild>
                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="h-10 w-full rounded-full"
                      >
                        <Link to="/auth" search={{ mode: "sign-in" }}>
                          Sign in
                        </Link>
                      </Button>
                    </SheetClose>
                  </div>
                )}
              </div>

              <div className="sidebar-scroll min-h-0 flex-1 overflow-y-scroll overscroll-y-contain px-4 py-4">
                <nav aria-label="Sidebar navigation" className="space-y-6">
                  <div>
                    <p className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Pages
                    </p>
                    <div className="flex flex-col gap-0.5">
                      <SheetClose asChild>
                        <Link
                          to="/"
                          className={cn(
                            "rounded-lg px-2.5 py-2.5 text-[15px] font-medium transition-colors hover:bg-secondary",
                            pathname === "/"
                              ? "bg-secondary text-foreground"
                              : "text-muted-foreground hover:text-foreground",
                          )}
                        >
                          Home
                        </Link>
                      </SheetClose>
                      {NAV_LINKS.map((item) => (
                        <SheetClose key={item.to} asChild>
                          <Link
                            to={item.to}
                            className={cn(
                              "rounded-lg px-2.5 py-2.5 text-[15px] font-medium transition-colors hover:bg-secondary",
                              pathname === item.to
                                ? "bg-secondary text-foreground"
                                : "text-muted-foreground hover:text-foreground",
                            )}
                          >
                            {item.label}
                          </Link>
                        </SheetClose>
                      ))}
                    </div>
                  </div>

                  <div className="border-t border-border pt-4">
                    <p className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Support &amp; trust
                    </p>
                    <div className="flex flex-col gap-0.5">
                      {SUPPORT_SIDEBAR_LINKS.map((item) => (
                        <SheetClose key={item.label} asChild>
                          <Link
                            to={item.to}
                            className={cn(
                              "rounded-lg px-2.5 py-2 text-sm transition-colors hover:bg-secondary",
                              pathname === item.to
                                ? "bg-secondary font-medium text-foreground"
                                : "text-muted-foreground hover:text-foreground",
                            )}
                          >
                            {item.label}
                          </Link>
                        </SheetClose>
                      ))}
                    </div>
                  </div>
                </nav>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
