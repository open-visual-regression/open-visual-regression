"use client";

import { cva, type VariantProps } from "class-variance-authority";
import { type ReactNode, type Ref } from "react";

import { Typography } from "@ovr/ui/components/typography";
import { cn } from "@ovr/ui/lib/utils";

import { useMultiLineCodeBlockContext } from "./MultiLineCodeBlockContext";

const multiLineCodeBlockLineVariants = cva("", {
  variants: {
    tone: {
      default: "text-ovr-fg",
      error: "font-semibold text-ovr-remove",
      muted: "text-ovr-fg-tertiary",
    },
  },
  defaultVariants: {
    tone: "default",
  },
});

const multiLineCodeBlockLineNumberVariants = cva(
  "shrink-0 text-right tabular-nums text-ovr-fg-muted select-none",
  {
    variants: {
      width: {
        default: "w-5",
        wide: "w-8",
      },
    },
    defaultVariants: {
      width: "default",
    },
  },
);

type MultiLineCodeBlockLineProps = {
  ref?: Ref<HTMLDivElement>;
  lineNumber: number;
  highlighted?: boolean;
  children: ReactNode;
  className?: string;
} & VariantProps<typeof multiLineCodeBlockLineVariants>;

export const MultiLineCodeBlockLine = ({
  ref,
  lineNumber,
  tone,
  highlighted = false,
  children,
  className,
}: MultiLineCodeBlockLineProps) => {
  const { lines, wrap, showLineNumbers } = useMultiLineCodeBlockContext();

  return (
    <div
      ref={ref}
      aria-current={highlighted ? "true" : undefined}
      className={cn("flex items-start gap-3 px-3", highlighted && "bg-ovr-accent-dim", className)}
    >
      {showLineNumbers ? (
        <Typography
          as="span"
          variant="code"
          className={multiLineCodeBlockLineNumberVariants({
            width: lines.length > 99 ? "wide" : "default",
          })}
        >
          {lineNumber}
        </Typography>
      ) : null}
      <Typography
        as="span"
        variant="code"
        className={cn(
          "min-w-0 flex-1",
          wrap ? "whitespace-pre-wrap break-words" : "whitespace-pre",
          multiLineCodeBlockLineVariants({ tone }),
        )}
      >
        {children}
      </Typography>
    </div>
  );
};
