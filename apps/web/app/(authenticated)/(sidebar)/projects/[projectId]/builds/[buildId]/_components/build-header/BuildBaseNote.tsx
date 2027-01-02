import type { ReactNode } from "react";

import { Icon, type IconProps } from "@ovr/ui/components/icon";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverTrigger,
} from "@ovr/ui/components/popover";
import { cn } from "@ovr/ui/lib/utils";

export type BuildBaseNoteProps = {
  icon: IconProps["icon"];
  label: string;
  className?: string;
  children: ReactNode;
};

export const BuildBaseNote = ({ icon, label, className, children }: BuildBaseNoteProps) => (
  <Popover>
    <PopoverTrigger
      openOnHover
      delay={0}
      aria-label={label}
      className={cn(
        "relative shrink-0 rounded-md after:absolute after:-inset-2 focus-visible:outline-2",
        className,
      )}
    >
      <Icon icon={icon} size={12} />
    </PopoverTrigger>
    <PopoverContent sideOffset={8} className="w-fit max-w-72">
      <PopoverDescription className="break-words">{children}</PopoverDescription>
    </PopoverContent>
  </Popover>
);
