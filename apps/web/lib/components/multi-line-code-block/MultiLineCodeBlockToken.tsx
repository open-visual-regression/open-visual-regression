import { cva, type VariantProps } from "class-variance-authority";
import { type ReactNode } from "react";

const multiLineCodeBlockTokenVariants = cva("", {
  variants: {
    tone: {
      default: "text-ovr-fg",
      comment: "text-ovr-fg-tertiary",
      keyword: "text-ovr-purple",
      string: "text-ovr-green",
      function: "text-ovr-blue",
      constant: "text-ovr-amber",
    },
  },
  defaultVariants: {
    tone: "default",
  },
});

type MultiLineCodeBlockTokenProps = {
  children: ReactNode;
} & VariantProps<typeof multiLineCodeBlockTokenVariants>;

export const MultiLineCodeBlockToken = ({ tone, children }: MultiLineCodeBlockTokenProps) => (
  <span className={multiLineCodeBlockTokenVariants({ tone })}>{children}</span>
);
