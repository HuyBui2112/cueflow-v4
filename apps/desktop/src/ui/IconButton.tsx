import { useState, type ButtonHTMLAttributes } from "react";
import * as Tooltip from "@radix-ui/react-tooltip";
import { Button } from "./Button";
import { Glyph, type Icon } from "./Icon";
export function IconButton({
  icon,
  label,
  ...props
}: { icon: Icon; label: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  const [host, setHost] = useState<HTMLButtonElement | null>(null);
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <Button
          ref={setHost}
          type="button"
          variant="ghost"
          size="icon"
          className="edit-tool"
          aria-label={label}
          {...props}
        >
          <Glyph icon={icon} />
        </Button>
      </Tooltip.Trigger>
      <Tooltip.Portal container={host?.closest("dialog")}>
        <Tooltip.Content
          sideOffset={5}
          collisionPadding={6}
          className="z-50 rounded-control border border-edge bg-raised px-2 py-1 text-xs text-ink shadow-lg"
        >
          {label}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
