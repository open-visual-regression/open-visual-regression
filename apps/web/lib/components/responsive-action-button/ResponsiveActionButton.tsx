import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

import { Button } from "@ovr/ui/components/button";
import { Icon, type LucideIcon } from "@ovr/ui/components/icon";
import { Skeleton } from "@ovr/ui/components/skeleton";
import { cn } from "@ovr/ui/lib/utils";

import { ButtonLink } from "@/lib/components/button-link/ButtonLink";

const responsiveActionButtonVariants = cva("w-7 gap-0 px-0", {
  variants: {
    labelFrom: {
      lg: "lg:w-auto lg:gap-1 lg:px-2.5",
      xl: "xl:w-auto xl:gap-1 xl:px-2.5",
    },
  },
  defaultVariants: {
    labelFrom: "lg",
  },
});

const responsiveActionButtonLabelVariants = cva("sr-only", {
  variants: {
    labelFrom: {
      lg: "lg:not-sr-only",
      xl: "xl:not-sr-only",
    },
  },
  defaultVariants: {
    labelFrom: "lg",
  },
});

type ResponsiveActionButtonProps = Omit<ComponentProps<typeof ButtonLink>, "href"> &
  Pick<ComponentProps<typeof Button>, "onClick"> & {
    icon: LucideIcon;
    iconPosition?: "start" | "end";
    href?: string | null;
  } & VariantProps<typeof responsiveActionButtonVariants>;

export const ResponsiveActionButton = ({
  icon,
  iconPosition = "start",
  labelFrom,
  children,
  className,
  href,
  variant = "outline",
  color = "neutral",
  size = "sm",
  ...props
}: ResponsiveActionButtonProps) => {
  const content = (
    <>
      {iconPosition === "start" ? <Icon icon={icon} /> : null}
      <span className={responsiveActionButtonLabelVariants({ labelFrom })}>{children}</span>
      {iconPosition === "end" ? <Icon icon={icon} /> : null}
    </>
  );

  const responsiveClassName = cn(responsiveActionButtonVariants({ labelFrom }), className);

  return href !== undefined ? (
    <ButtonLink
      href={href}
      variant={variant}
      color={color}
      size={size}
      className={responsiveClassName}
      {...props}
    >
      {content}
    </ButtonLink>
  ) : (
    <Button variant={variant} color={color} size={size} className={responsiveClassName} {...props}>
      {content}
    </Button>
  );
};

type ResponsiveActionButtonSkeletonProps = { className?: string };

export const ResponsiveActionButtonSkeleton = ({
  className,
}: ResponsiveActionButtonSkeletonProps) => (
  <Skeleton className={cn("h-7 w-7 shrink-0 rounded-md", className)} />
);
