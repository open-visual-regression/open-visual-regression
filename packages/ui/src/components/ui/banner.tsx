import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

import { cn } from "../../lib/utils";
import { alertColorVariants } from "./alert";

const bannerVariants = cva(
  "flex w-full shrink-0 items-center gap-2.5 border-b px-3 py-1.5 text-left text-xs/relaxed *:[svg]:size-3.25 *:[svg]:shrink-0 *:[svg]:text-current",
  {
    variants: {
      color: alertColorVariants,
    },
    defaultVariants: {
      color: "blue",
    },
  },
);

/** A full-width strip for site-wide announcements, in the same colours as `Alert`. */
const Banner = ({
  className,
  color,
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof bannerVariants>) => {
  return (
    <div
      data-slot="banner"
      role="status"
      className={cn(bannerVariants({ color }), className)}
      {...props}
    />
  );
};

const BannerMessage = ({ className, ...props }: React.ComponentProps<"p">) => {
  return (
    <p
      data-slot="banner-message"
      className={cn("min-w-0 flex-1 font-semibold break-words text-current", className)}
      {...props}
    />
  );
};

const BannerLink = ({ className, children, ...props }: React.ComponentProps<"a">) => {
  return (
    <a
      data-slot="banner-link"
      className={cn(
        "font-normal text-ovr-fg-secondary underline underline-offset-3 hover:text-ovr-fg",
        className,
      )}
      {...props}
    >
      {children}
    </a>
  );
};

export { Banner, BannerMessage, BannerLink };
