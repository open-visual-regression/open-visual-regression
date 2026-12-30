"use client";

import { Toolbar as ToolbarPrimitive } from "@base-ui/react/toolbar";
import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip";
import { cva } from "class-variance-authority";
import * as React from "react";

import { cn } from "../../lib/utils";
import { ChartTooltip } from "./chart";
import type { SegmentColor } from "./segmented-progress";
import { Typography } from "./typography";

const barVariants = cva("", {
  variants: {
    color: {
      green: "bg-ovr-green",
      amber: "bg-ovr-amber",
      red: "bg-ovr-red",
      blue: "bg-ovr-blue",
      gray: "bg-ovr-gray",
      purple: "bg-ovr-purple",
    },
  },
});

type BarStripTooltip = {
  title: string;
  label: string;
  description: string;
  color: SegmentColor;
  action?: React.ReactNode;
};

type BarStripContextValue = {
  isTouch: boolean;
  onItemTap: (itemId: string) => void;
};

const BarStripContext = React.createContext<BarStripContextValue | null>(null);

const useBarStrip = () => {
  const context = React.useContext(BarStripContext);

  if (!context) {
    throw new Error("BarStrip components must be used within a BarStrip");
  }

  return context;
};

type BarStripEmptySlotsProps = {
  count: number;
  children?: React.ReactNode;
};

const BarStripEmptySlots = ({ count, children }: BarStripEmptySlotsProps) =>
  Array.from({ length: Math.max(0, count) }, (_, index) => (
    <div key={index} aria-hidden className="group min-w-0 flex-1 pr-px">
      {children}
    </div>
  ));

type BarStripProps = Omit<ToolbarPrimitive.Root.Props, "children"> & {
  "aria-label": string;
  slots?: number;
  children: React.ReactNode;
};

const BarStrip = ({ slots = 0, className, children, ...props }: BarStripProps) => {
  const [openItemId, setOpenItemId] = React.useState<string | null>(null);
  const [isTouch, setIsTouch] = React.useState(false);

  const handleOpenChange = (open: boolean, details: TooltipPrimitive.Root.ChangeEventDetails) => {
    if (isTouch && details.reason === "trigger-hover") {
      return;
    }

    setOpenItemId(open ? (details.trigger?.id ?? null) : null);
  };

  const handlePointer = (event: React.PointerEvent) => {
    setIsTouch(event.pointerType !== "mouse");
  };

  const contextValue = React.useMemo(() => ({ isTouch, onItemTap: setOpenItemId }), [isTouch]);

  return (
    <TooltipPrimitive.Root<BarStripTooltip>
      open={openItemId !== null}
      triggerId={openItemId}
      onOpenChange={handleOpenChange}
    >
      {({ payload }) => (
        <>
          <ToolbarPrimitive.Root
            data-slot="bar-strip"
            loopFocus={false}
            onPointerEnter={handlePointer}
            onPointerDown={handlePointer}
            className={cn("-my-2 flex", className)}
            {...props}
          >
            <BarStripEmptySlots count={slots - React.Children.count(children)}>
              <div className="flex h-10 items-end py-2">
                <div className="h-4 w-full bg-ovr-active group-first:rounded-l-xs" />
              </div>
            </BarStripEmptySlots>
            <BarStripContext.Provider value={contextValue}>{children}</BarStripContext.Provider>
          </ToolbarPrimitive.Root>
          <TooltipPrimitive.Portal>
            <TooltipPrimitive.Positioner side="top" sideOffset={4} className="isolate z-50">
              <TooltipPrimitive.Popup data-slot="bar-strip-tooltip">
                {payload ? (
                  <ChartTooltip title={payload.title}>
                    <span className="flex items-baseline gap-1 font-mono text-badge text-ovr-fg-secondary">
                      <span className={cn("size-2", barVariants({ color: payload.color }))} />
                      {payload.label}
                    </span>
                    <Typography variant="caption" className="truncate">
                      {payload.description}
                    </Typography>
                    {isTouch ? payload.action : null}
                  </ChartTooltip>
                ) : null}
              </TooltipPrimitive.Popup>
            </TooltipPrimitive.Positioner>
          </TooltipPrimitive.Portal>
        </>
      )}
    </TooltipPrimitive.Root>
  );
};

type BarStripItemProps = Omit<ToolbarPrimitive.Link.Props, "id" | "color" | "title" | "children"> &
  BarStripTooltip & {
    current?: boolean;
    tabStop?: boolean;
    marked?: boolean;
  };

const BarStripItem = ({
  title,
  label,
  description,
  color,
  action,
  current = false,
  tabStop = current,
  marked = false,
  className,
  render,
  onClick,
  ...props
}: BarStripItemProps) => {
  const { isTouch, onItemTap } = useBarStrip();

  const handleClick: BarStripItemProps["onClick"] = (event) => {
    const isKeyboard = event.detail === 0;

    if (isTouch && !isKeyboard) {
      event.preventDefault();
      onItemTap(event.currentTarget.id);
      return;
    }

    onClick?.(event);
  };

  return (
    <TooltipPrimitive.Trigger
      delay={0}
      closeOnClick={!isTouch}
      payload={{ title, label, description, color, action } satisfies BarStripTooltip}
      render={
        <ToolbarPrimitive.Link
          data-slot="bar-strip-item"
          aria-label={`${title}, ${label}, ${description}`}
          aria-current={current ? "true" : undefined}
          data-composite-item-active={tabStop ? "" : undefined}
          render={render}
          onClick={handleClick}
          className={cn(
            "group flex min-w-0 flex-1 flex-col items-center gap-0.5 py-2 pr-px outline-none",
            className,
          )}
          {...props}
        />
      }
    >
      <span className="flex h-6 w-full items-end">
        <span
          className={cn(
            "w-full border border-transparent group-first:rounded-l-xs group-last:rounded-r-xs group-hover:brightness-125 group-focus-visible:relative group-focus-visible:z-1 group-focus-visible:border-ovr-accent group-focus-visible:ring-2 group-focus-visible:ring-ovr-accent/35",
            current ? "h-6" : "h-4 group-hover:h-5 group-focus-visible:h-5",
            barVariants({ color }),
          )}
        />
      </span>
      {marked ? <span className="size-1 rounded-full bg-ovr-fg-secondary" /> : null}
    </TooltipPrimitive.Trigger>
  );
};

type BarStripLabelsProps = {
  slots: number;
  count: number;
  start?: React.ReactNode;
  end: React.ReactNode;
};

const BarStripLabels = ({ slots, count, start, end }: BarStripLabelsProps) => (
  <div data-slot="bar-strip-labels" className="flex whitespace-nowrap">
    <BarStripEmptySlots count={slots - count} />
    {start ? <div className="flex min-w-0 flex-1 pr-px">{start}</div> : null}
    <BarStripEmptySlots count={start ? count - 2 : count - 1} />
    <div className="flex min-w-0 flex-1 justify-end pr-px">{end}</div>
  </div>
);

type BarStripMarkLegendProps = {
  children: React.ReactNode;
};

const BarStripMarkLegend = ({ children }: BarStripMarkLegendProps) => (
  <li className="flex items-center gap-1 font-mono text-badge text-ovr-fg-secondary">
    <span className="size-1 rounded-full bg-ovr-fg-secondary" />
    {children}
  </li>
);

export { BarStrip, BarStripItem, BarStripLabels, BarStripMarkLegend };
export type { BarStripItemProps, BarStripProps };
