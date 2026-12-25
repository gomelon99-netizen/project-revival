import type { AgentSettings } from "@/lib/agent/types";
import {
  isPopulatedProduct,
  isPopulatedService,
  resolveOfferingMode,
} from "@/lib/commerce/catalog";

export type MissingSectionId =
  "business_name" | "business_profile" | "catalog" | "rules" | "agent_identity";

export interface MissingSection {
  id: MissingSectionId;
  label: string;
  description: string;
  to: "/commerce" | "/agent";
  menu?: "profile";
}

export function getMissingSetupSections(settings: AgentSettings): MissingSection[] {
  const k = settings.knowledge;
  const offeringMode = resolveOfferingMode(k);

  const isBusinessNamePending = !k.businessName.trim();
  const isCategoryPending = !k.category.trim();
  const isDescriptionPending = !k.business.trim();

  const hasProducts = k.productsStructured.some(isPopulatedProduct) || Boolean(k.products.trim());
  const hasServices = k.servicesStructured.some(isPopulatedService) || Boolean(k.services.trim());
  const isCatalogPending = !hasProducts && !hasServices;

  const hasFaqsOrPolicies =
    Boolean(k.faq.trim()) ||
    Boolean(k.policies.trim()) ||
    k.faqEntries.some((item) => Boolean(item.question.trim() || item.answer.trim())) ||
    k.policyEntries.some((item) => Boolean(item.trim()));
  const isRulesPending = !hasFaqsOrPolicies;

  const isAgentIdentityPending = !settings.personality.name.trim();

  const sections: MissingSection[] = [];

  if (isBusinessNamePending) {
    sections.push({
      id: "business_name",
      label: "Business name",
      description: "Tell customers and your assistant who you are.",
      to: "/commerce",
      menu: "profile",
    });
  }

  if (isCategoryPending || isDescriptionPending) {
    sections.push({
      id: "business_profile",
      label: "Business category & description",
      description: "Help your assistant understand what you do.",
      to: "/commerce",
      menu: "profile",
    });
  }

  if (isCatalogPending) {
    sections.push({
      id: "catalog",
      label: offeringMode === "services" ? "Services & availability" : "Products & delivery",
      description:
        offeringMode === "services"
          ? "Add a service or booking notes so customers know what to book."
          : "Add a product or delivery notes so customers can order.",
      to: "/commerce",
    });
  }

  if (isRulesPending) {
    sections.push({
      id: "rules",
      label: "FAQs and policies",
      description: "Share common questions, returns, refunds, or booking rules.",
      to: "/commerce",
      menu: "profile",
    });
  }

  if (isAgentIdentityPending) {
    sections.push({
      id: "agent_identity",
      label: "Agent identity & persona",
      description: "Name your assistant and choose how it greets customers.",
      to: "/agent",
    });
  }

  return sections;
}
