import { useState } from "react";

import { cn } from "@/lib/utils";

export function EditorialPhoto({
  src,
  alt,
  caption,
  aspectClass = "aspect-[4/3]",
  className,
  priority = false,
}: {
  src: string;
  alt: string;
  caption?: string;
  aspectClass?: string;
  className?: string;
  priority?: boolean;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <figure className={cn("m-0", className)}>
      <div
        className={cn(
          "relative overflow-hidden rounded-xl border border-border bg-[#f3f3ef] dark:bg-secondary/40",
          aspectClass,
        )}
      >
        {!failed ? (
          <img
            src={src}
            alt={alt}
            loading={priority ? "eager" : "lazy"}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full flex-col justify-between p-6 text-muted-foreground">
            <span className="font-mono text-xs">relay · Studio</span>
            <p className="max-w-xs text-sm leading-relaxed text-foreground">{alt}</p>
          </div>
        )}
      </div>
      {caption && (
        <figcaption className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}
