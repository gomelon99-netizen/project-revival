/**
 * One place for the public-facing facts used across the marketing pages and legal documents.
 *
 * Before publishing, replace the values marked PLACEHOLDER with your real company details.
 * Terms, Privacy and the footer all read from here, so you only need to edit them once.
 */
export const SITE = {
  name: "relay",
  wordmark: "relay",
  tagline: "Your WhatsApp, answered with care.",
  /** PLACEHOLDER — the inbox people reach you on. */
  email: "hello@relay.example",
  /** PLACEHOLDER — the support address shown on legal pages. */
  legalEmail: "legal@relay.example",

  company: {
    /** PLACEHOLDER — registered company name. */
    legalName: "Relay",
    /** PLACEHOLDER — postal / registered address. */
    address: "Nairobi, Kenya",
    /** PLACEHOLDER — country whose courts hear disputes. */
    jurisdiction: "the Republic of Kenya",
    governingLaw: "the laws of Kenya",
  },

  updated: {
    terms: "16 December 2026",
    privacy: "16 December 2026",
  },
} as const;

export const NAV_LINKS = [
  { href: "/how-it-works", label: "How it works" },
  { href: "/security", label: "Security" },
  { href: "/#modes", label: "Modes" },
  { href: "/#faq", label: "FAQ" },
] as const;
