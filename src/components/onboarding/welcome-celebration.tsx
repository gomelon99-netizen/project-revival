import { ArrowRight } from "lucide-react";
import { useEffect, useRef } from "react";

import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  decay: number;
  radius: number;
  color: string;
}

interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
}

const FIREWORK_COLORS = [
  "#141413", // deep ink
  "#14532d", // relay forest green
  "#15803d", // emerald
  "#ffffff", // crisp white
  "#854d0e", // warm gold-amber
];

function FireworksCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const onResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", onResize);

    const rockets: Rocket[] = [];
    const particles: Particle[] = [];

    const burst = (x: number, y: number, primaryColor: string) => {
      const count = 48;
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
        const speed = 2.2 + Math.random() * 5.2;
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          alpha: 1,
          decay: 0.012 + Math.random() * 0.012,
          radius: 1.8 + Math.random() * 2.2,
          color:
            i % 4 === 0
              ? "#ffffff"
              : FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)] || primaryColor,
        });
      }
    };

    const launchRocket = (xRatio?: number) => {
      const x = width * (xRatio ?? 0.16 + Math.random() * 0.68);
      rockets.push({
        x,
        y: height + 8,
        vx: (Math.random() - 0.5) * 1.8,
        vy: -(8.5 + Math.random() * 4.5),
        targetY: height * (0.16 + Math.random() * 0.32),
        color: FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)] ?? "#14532d",
      });
    };

    // Opening bursts immediately so the screen feels celebratory from frame 1.
    burst(width * 0.24, height * 0.28, "#14532d");
    burst(width * 0.76, height * 0.26, "#141413");
    launchRocket(0.5);

    const launchTimer = window.setInterval(() => {
      launchRocket();
      if (Math.random() > 0.45) launchRocket();
    }, 520);

    const frame = () => {
      ctx.clearRect(0, 0, width, height);

      for (let i = rockets.length - 1; i >= 0; i -= 1) {
        const r = rockets[i]!;
        r.x += r.vx;
        r.y += r.vy;
        r.vy += 0.12;

        ctx.beginPath();
        ctx.arc(r.x, r.y, 2.4, 0, Math.PI * 2);
        ctx.fillStyle = r.color;
        ctx.fill();

        if (r.vy >= 0 || r.y <= r.targetY) {
          burst(r.x, r.y, r.color);
          rockets.splice(i, 1);
        }
      }

      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i]!;
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.985;
        p.vy = p.vy * 0.985 + 0.075;
        p.alpha -= p.decay;

        if (p.alpha <= 0) {
          particles.splice(i, 1);
          continue;
        }

        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      animId = window.requestAnimationFrame(frame);
    };

    animId = window.requestAnimationFrame(frame);

    return () => {
      window.clearInterval(launchTimer);
      window.cancelAnimationFrame(animId);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0" />
  );
}

export function WelcomeCelebration({
  businessName,
  offeringType = "products",
  skipped = false,
  welcomeEmailSent = false,
  onContinue,
}: {
  businessName: string;
  offeringType?: "products" | "services";
  skipped?: boolean | undefined;
  welcomeEmailSent?: boolean | undefined;
  onContinue: () => void;
}) {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onContinue();
    }, 3600);
    return () => window.clearTimeout(timer);
  }, [onContinue]);

  const cleanName = businessName.trim();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to Relay"
      className="fixed inset-0 z-[70] flex min-h-dvh w-full flex-col items-center justify-center overflow-hidden bg-[#cbf976] px-5 py-8 text-center text-[#141413] sm:px-6"
    >
      <FireworksCanvas />

      <div className="rise relative z-10 mx-auto flex w-full max-w-2xl flex-col items-center">
        <div className="mb-5 sm:mb-6">
          <Logo tone="mono" />
        </div>

        <h1 className="text-balance font-display text-[1.75rem] font-bold leading-[1.15] tracking-[-0.03em] text-[#141413] sm:text-[2.85rem]">
          {cleanName ? (
            <>
              Welcome to <span className="font-script font-normal">relay</span>, {cleanName}.
            </>
          ) : (
            <>
              Welcome to <span className="font-script font-normal">relay</span>.
            </>
          )}
        </h1>

        <p className="mt-3.5 max-w-lg text-pretty text-[15px] leading-relaxed text-[#141413]/85 sm:mt-4 sm:text-lg">
          {skipped
            ? "Your workspace is ready and your dashboard is open. You can finish setting up your business details anytime in Settings."
            : offeringType === "services"
              ? "Your WhatsApp AI agent is trained, your service bookings workspace is ready, and your shared inbox is open."
              : "Your WhatsApp AI agent is trained, your store catalog & orders workspace is ready, and your shared inbox is open."}
        </p>

        <div className="mt-8 flex w-full flex-col items-center gap-3 sm:mt-9">
          <Button
            type="button"
            size="lg"
            onClick={onContinue}
            className="h-11 w-full max-w-xs rounded-full bg-[#141413] px-7 text-sm font-medium text-[#cbf976] shadow-none hover:bg-[#141413]/90 sm:w-auto"
          >
            <span>Go to dashboard</span>
            <ArrowRight className="ml-2 size-4" />
          </Button>
          <p className="text-xs font-medium text-[#141413]/65">
            {welcomeEmailSent
              ? "Welcome email sent · Directing you to your dashboard…"
              : "Directing you to your dashboard…"}
          </p>
        </div>
      </div>
    </div>
  );
}
