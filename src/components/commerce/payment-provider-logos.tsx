import type { OnlinePaymentProviderId } from "@/lib/agent/types";
import { cn } from "@/lib/utils";

export interface PaymentProviderMeta {
  id: OnlinePaymentProviderId;
  name: string;
  tagline: string;
  placeholder: string;
  fieldLabel: string;
}

export const ONLINE_PAYMENT_PROVIDER_META: readonly PaymentProviderMeta[] = [
  {
    id: "paypal",
    name: "PayPal",
    tagline: "Cards & PayPal balance",
    placeholder: "https://paypal.me/yourbusiness or email",
    fieldLabel: "PayPal.me link or account email",
  },
  {
    id: "stripe",
    name: "Stripe",
    tagline: "Global cards & Apple/Google Pay",
    placeholder: "https://buy.stripe.com/...",
    fieldLabel: "Stripe payment link",
  },
  {
    id: "pesapal",
    name: "Pesapal",
    tagline: "East Africa cards & mobile money",
    placeholder: "https://payments.pesapal.com/...",
    fieldLabel: "Pesapal payment link or merchant code",
  },
  {
    id: "paystack",
    name: "Paystack",
    tagline: "Africa cards, transfers & mobile money",
    placeholder: "https://paystack.com/pay/...",
    fieldLabel: "Paystack payment link",
  },
  {
    id: "flutterwave",
    name: "Flutterwave",
    tagline: "Global & pan-African checkout",
    placeholder: "https://flutterwave.com/pay/...",
    fieldLabel: "Flutterwave payment link",
  },
  {
    id: "bachs",
    name: "Bachs",
    tagline: "Modern checkout & payouts",
    placeholder: "https://pay.bachs.io/...",
    fieldLabel: "Bachs payment link or merchant ID",
  },
] as const;

export function PaymentProviderLogo({
  id,
  className,
}: {
  id: OnlinePaymentProviderId;
  className?: string;
}) {
  switch (id) {
    case "paypal":
      return (
        <span
          className={cn(
            "inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-white text-[#003087]",
            className,
          )}
          aria-hidden="true"
        >
          <svg viewBox="0 0 24 24" className="size-5" fill="none">
            <path
              d="M7.6 19.5H5.2a.5.5 0 0 1-.49-.58l1.9-12a.75.75 0 0 1 .74-.63h5.1c2.5 0 4.05 1.13 3.74 3.4-.3 2.2-1.95 3.36-4.4 3.36H9.7l-.95 5.9a.6.6 0 0 1-.59.55h-.56Z"
              fill="#003087"
            />
            <path
              d="M11.15 20.5H8.9a.45.45 0 0 1-.44-.52l1.6-10.1a.65.65 0 0 1 .64-.55h4.3c2.1 0 3.4.96 3.12 2.86-.26 1.84-1.64 2.82-3.7 2.82H12.7l-.78 4.97a.55.55 0 0 1-.54.52h-.23Z"
              fill="#009CDE"
            />
          </svg>
        </span>
      );
    case "stripe":
      return (
        <span
          className={cn(
            "inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-[#635BFF] text-white",
            className,
          )}
          aria-hidden="true"
        >
          <svg viewBox="0 0 24 24" className="size-5" fill="none">
            <path
              d="M13.55 9.88c0-.72.6-.99 1.59-.99 1.42 0 3.21.43 4.63 1.2V5.7c-1.55-.62-3.09-.86-4.63-.86-3.78 0-6.3 1.98-6.3 5.28 0 5.15 7.09 4.33 7.09 6.55 0 .85-.74 1.12-1.78 1.12-1.54 0-3.5-.63-5.06-1.48v4.44c1.72.74 3.46 1.06 5.06 1.06 3.88 0 6.54-1.92 6.54-5.26-.02-5.56-7.14-4.57-7.14-6.67Z"
              fill="currentColor"
              transform="translate(-2.2 -1) scale(0.92)"
            />
          </svg>
        </span>
      );
    case "pesapal":
      return (
        <span
          className={cn(
            "inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-white",
            className,
          )}
          aria-hidden="true"
        >
          <svg viewBox="0 0 24 24" className="size-5" fill="none">
            <circle cx="9" cy="12" r="5" fill="#0071BC" />
            <circle cx="15" cy="12" r="5" fill="#E31837" fillOpacity="0.88" />
            <path d="M12 7.8a5 5 0 0 1 0 8.4 5 5 0 0 1 0-8.4Z" fill="#2A1F6F" />
          </svg>
        </span>
      );
    case "paystack":
      return (
        <span
          className={cn(
            "inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-[#011B33]",
            className,
          )}
          aria-hidden="true"
        >
          <svg viewBox="0 0 24 24" className="size-5" fill="none">
            <rect x="4.5" y="5.5" width="15" height="2.4" rx="1.2" fill="#00C3F7" />
            <rect x="4.5" y="9.8" width="15" height="2.4" rx="1.2" fill="#00C3F7" />
            <rect x="4.5" y="14.1" width="9.5" height="2.4" rx="1.2" fill="#00C3F7" />
            <rect x="4.5" y="18.1" width="15" height="2.4" rx="1.2" fill="#00C3F7" opacity="0.65" />
          </svg>
        </span>
      );
    case "flutterwave":
      return (
        <span
          className={cn(
            "inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-[#FFF8EB]",
            className,
          )}
          aria-hidden="true"
        >
          <svg viewBox="0 0 24 24" className="size-5" fill="none">
            <path
              d="M5 12.5c0-3.8 3.2-6.8 7-6.8 2.8 0 5.3 1.6 6.4 4.1-2.5-.9-5.3.2-6.6 2.6-1.1 2-.5 4.4 1.2 5.9-4.3.7-8-2-8-5.8Z"
              fill="#F5A623"
            />
            <path
              d="M11.8 12.4c1.2-2.2 3.8-3.2 6.2-2.4-.5 4.4-4.1 7.8-8.6 7.8 2-.9 3.1-3.1 2.4-5.4Z"
              fill="#009A49"
            />
            <circle cx="16.5" cy="7.5" r="1.8" fill="#E84C3D" />
          </svg>
        </span>
      );
    case "bachs":
      return (
        <span
          className={cn(
            "inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-[#111827] text-white",
            className,
          )}
          aria-hidden="true"
        >
          <svg viewBox="0 0 24 24" className="size-5" fill="none">
            <path
              d="M7 5.5h5.8c2.2 0 3.7 1.2 3.7 3.1 0 1.3-.7 2.3-1.9 2.7 1.5.4 2.4 1.5 2.4 3.1 0 2.2-1.7 3.6-4.2 3.6H7V5.5Zm2.8 4.8h2.6c.9 0 1.4-.5 1.4-1.3s-.5-1.2-1.4-1.2H9.8v2.5Zm0 5.4h2.9c1 0 1.6-.5 1.6-1.4 0-.9-.6-1.5-1.6-1.5H9.8v2.9Z"
              fill="currentColor"
            />
            <circle cx="18.2" cy="17.8" r="1.6" fill="#CBF976" />
          </svg>
        </span>
      );
  }
}
