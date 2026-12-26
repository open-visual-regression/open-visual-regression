import Link from "next/link";
import type { ComponentProps } from "react";

import { Button, buttonVariants } from "@ovr/ui/components/button";
import { cn } from "@ovr/ui/lib/utils";

type ButtonLinkProps = Pick<
  ComponentProps<typeof Button>,
  "aria-label" | "children" | "color" | "disabled" | "size" | "variant"
> &
  Pick<ComponentProps<typeof Link>, "className" | "rel" | "target"> & {
    href: string | null;
  };

export const ButtonLink = ({
  children,
  className,
  color,
  disabled,
  href,
  rel,
  size,
  target,
  variant,
  ...props
}: ButtonLinkProps) => {
  const isDisabled = disabled || !href;

  return isDisabled ? (
    <Button {...props} className={className} color={color} size={size} variant={variant} disabled>
      {children}
    </Button>
  ) : (
    <Link
      {...props}
      className={cn(buttonVariants({ variant, color, size, className }))}
      data-slot="button"
      href={href}
      rel={rel}
      target={target}
    >
      {children}
    </Link>
  );
};
