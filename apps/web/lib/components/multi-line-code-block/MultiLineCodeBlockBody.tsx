"use client";

import type { JSX } from "react";

import { cn } from "@ovr/ui/lib/utils";

import { useMultiLineCodeBlockContext } from "./MultiLineCodeBlockContext";

type MultiLineCodeBlockBodyProps = JSX.IntrinsicElements["div"];

export const MultiLineCodeBlockBody = ({
  className,
  children,
  ...props
}: MultiLineCodeBlockBodyProps) => {
  const { wrap } = useMultiLineCodeBlockContext();

  return (
    <div
      {...props}
      className={cn("py-2", wrap ? "overflow-x-hidden" : "overflow-x-auto", className)}
    >
      {wrap ? children : <div className="w-max min-w-full">{children}</div>}
    </div>
  );
};
