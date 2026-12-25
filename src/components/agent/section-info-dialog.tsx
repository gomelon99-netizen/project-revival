import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface SectionHelp {
  overview: string;
  items: { title: string; text: string }[];
  note?: string;
}

const SECTION_HELP: Record<string, SectionHelp> = {
  mode: {
    overview:
      "Choose how much your assistant does on its own versus waiting for you to review in Inbox.",
    items: [
      {
        title: "Reply automatically",
        text: "Answers customers right away and hands over only when something needs a person.",
      },
      {
        title: "Reply & ask me when unsure",
        text: "Handles everyday questions automatically, and checks with you on sensitive requests.",
      },
      {
        title: "Draft replies only",
        text: "Writes suggested replies for you inside Inbox so nothing goes out without your click.",
      },
    ],
    note: "You can switch modes anytime without losing any of your other settings.",
  },
  assistant: {
    overview:
      "Set who your assistant introduces itself as, its welcome message, and how friendly or formal its replies sound.",
    items: [
      {
        title: "Automatic language matching",
        text: "Your assistant automatically replies in the same language the customer uses.",
      },
      {
        title: "Business facts stay in Business",
        text: "Prices, products, services, delivery details, and opening hours are pulled directly from your Business profile.",
      },
    ],
  },
  permissions: {
    overview:
      "Decide what your assistant can do on its own, what needs your approval, and what should always go straight to a person.",
    items: [
      {
        title: "Allowed automatically",
        text: "Handles this right away without waiting for you.",
      },
      {
        title: "Only from Business info",
        text: "Answers using only the prices, stock, and rules saved in your Business profile.",
      },
      {
        title: "Check with team first",
        text: "Starts helping, then asks someone on your team to confirm the details.",
      },
      {
        title: "Ask my approval first",
        text: "Drafts the reply in Inbox and waits for you to approve before sending.",
      },
      {
        title: "Always pass to a human",
        text: "Never replies to this request itself and passes the chat directly to you.",
      },
    ],
  },
  handover: {
    overview:
      "Choose when the assistant steps back for a real person, who receives the chat, and whether to send polite follow-up reminders.",
    items: [
      {
        title: "Stepping in automatically",
        text: "Pause AI replies on specific words, upset customers, uncertain answers, or long back-and-forth chats.",
      },
      {
        title: "Who receives handovers",
        text: "Notify teammates in turn or always route to your primary contact.",
      },
      {
        title: "Follow-up reminders",
        text: "Send a polite check-in if a customer goes quiet mid-chat (never sent when set to Draft replies only).",
      },
    ],
  },
};

export function SectionInfoDialog({
  open,
  onOpenChange,
  sectionId,
  title,
  subtitle,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sectionId: string;
  title: string;
  subtitle: string;
}) {
  const help = SECTION_HELP[sectionId];
  if (!help) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto p-5 sm:max-w-md">
        <DialogHeader className="space-y-1 text-left">
          <DialogTitle className="text-base font-semibold">{title}</DialogTitle>
          <DialogDescription className="text-xs">{subtitle}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 pt-1 text-xs leading-relaxed text-muted-foreground">
          <p className="text-foreground/90">{help.overview}</p>
          <div className="divide-y divide-border border-y border-border">
            {help.items.map((item) => (
              <div key={item.title} className="py-2.5">
                <p className="font-medium text-foreground">{item.title}</p>
                <p className="mt-0.5 text-muted-foreground">{item.text}</p>
              </div>
            ))}
          </div>
          {help.note && <p className="text-[11px] text-muted-foreground">{help.note}</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
