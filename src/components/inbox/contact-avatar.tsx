import { Users } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { initials, isGroupJid } from "@/lib/format";
import { cn } from "@/lib/utils";

export function ContactAvatar({
  name,
  jid,
  pictureUrl,
  className,
}: {
  name: string;
  jid: string;
  pictureUrl: string | null;
  className?: string;
}) {
  return (
    <Avatar className={cn("size-11 shrink-0", className)}>
      {pictureUrl && <AvatarImage src={pictureUrl} alt="" referrerPolicy="no-referrer" />}
      <AvatarFallback className="bg-accent text-sm font-medium text-accent-foreground">
        {isGroupJid(jid) ? <Users className="size-4" /> : initials(name)}
      </AvatarFallback>
    </Avatar>
  );
}
