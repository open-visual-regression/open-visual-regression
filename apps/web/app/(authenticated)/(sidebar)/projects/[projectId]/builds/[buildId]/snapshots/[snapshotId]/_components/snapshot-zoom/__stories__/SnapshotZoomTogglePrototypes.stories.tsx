/**
 * Design prototypes for comparing baseline and new in the zoom modal. Not shipped: these stories
 * exist to try the options side by side.
 *
 * A–F were the first round, where switching happens on a toolbar control or the keyboard. G–I
 * follow the convention of photo editors' before/after (a blink comparator) and Chromatic's
 * flip key: the two images stay aligned in place, and you switch on the image itself or with a
 * key. The toolbar only says which side you're on; it isn't the way you switch.
 */
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { TransformComponent, TransformWrapper, useControls } from "react-zoom-pan-pinch";

import { Button } from "@ovr/ui/components/button";
import { Icon, RefreshCwIcon } from "@ovr/ui/components/icon";
import { KeyHint } from "@ovr/ui/components/key-hint";
import {
  SegmentedTabs,
  SegmentedTabsList,
  SegmentedTabsTrigger,
} from "@ovr/ui/components/segmented-tabs";
import { Switch } from "@ovr/ui/components/switch";
import { Typography } from "@ovr/ui/components/typography";
import { cn } from "@ovr/ui/lib/utils";

import { getCanvasSize } from "../../snapshot-pane/canvasSize";
import { SnapshotFrameImage } from "../../snapshot-pane/SnapshotFrameImage";
import type { BaselineSnapshotPaneData, SnapshotPaneData } from "../../snapshot-pane/types";

type View = "baseline" | "new";

const baseline: BaselineSnapshotPaneData = {
  imagePath: "/api/storage/baseline-desktop.png",
  deviceScaleFactor: 1,
  imageSize: { width: 1280, height: 995 },
  alt: "baseline snapshot of Button Primary",
  commitSha: "abc1234567890",
  commitUrl: "https://github.com/acme/web/commit/abc1234567890",
};

const newSnapshot: SnapshotPaneData = {
  imagePath: "/api/storage/new-desktop.png",
  deviceScaleFactor: 1,
  imageSize: { width: 1280, height: 973 },
  alt: "snapshot of Button Primary",
};

const diffImages = {
  baseline: "/api/storage/diff-desktop-baseline.png",
  newSnapshot: "/api/storage/diff-desktop-new.png",
};

const canvasSize = getCanvasSize([baseline, newSnapshot]);

// ---------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------

/** Listens for keys on the window, ignoring typing in form fields. */
const useWindowKeys = (handlers: {
  onKeyDown?: (event: KeyboardEvent) => void;
  onKeyUp?: (event: KeyboardEvent) => void;
}) => {
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => handlers.onKeyDown?.(event));
  const onKeyUp = useEffectEvent((event: KeyboardEvent) => handlers.onKeyUp?.(event));

  useEffect(() => {
    const isTyping = (event: KeyboardEvent) =>
      event.target instanceof HTMLElement &&
      (event.target.tagName === "INPUT" || event.target.isContentEditable) &&
      (event.target as HTMLInputElement).type !== "range";
    const down = (event: KeyboardEvent) => !isTyping(event) && onKeyDown(event);
    const up = (event: KeyboardEvent) => !isTyping(event) && onKeyUp(event);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);
};

/** The modal frame: toolbar on top, pan/zoom canvas below. Always open for prototyping. */
const Shell = ({
  toolbar,
  overlay,
  panningDisabled = false,
  children,
}: {
  toolbar: React.ReactNode;
  panningDisabled?: boolean;
  /** Drawn over the canvas, outside the zoom transform. */
  overlay?: React.ReactNode;
  children: React.ReactNode;
}) => (
  <div className="flex h-dvh w-screen p-4">
    <div className="flex flex-1 flex-col overflow-hidden rounded-xl border border-ovr-border bg-ovr-elevated">
      <TransformWrapper
        minScale={0.05}
        maxScale={16}
        limitToBounds={false}
        centerOnInit
        panning={{ disabled: panningDisabled }}
      >
        <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-ovr-border-subtle px-4 py-2">
          {toolbar}
        </div>
        <div className="relative min-h-0 flex-1 overflow-hidden bg-ovr-inset">
          <FitOnMount />
          {children}
          {overlay}
        </div>
      </TransformWrapper>
    </div>
  </div>
);

const FitOnMount = () => {
  const { fitToView } = useControls();
  const fit = useEffectEvent(() => fitToView({ maxScale: 1, animationTime: 0 }));
  useEffect(() => {
    const id = requestAnimationFrame(() => fit());
    return () => cancelAnimationFrame(id);
  }, []);
  return null;
};

/** Both images stacked in one zoomable canvas, with a style per layer. */
const Canvas = ({
  showDiff,
  baselineStyle,
  newStyle,
  diffOn,
  contentRef,
  children,
}: {
  showDiff: boolean;
  baselineStyle?: React.CSSProperties;
  newStyle?: React.CSSProperties;
  /** Which image's diff overlay to show. */
  diffOn: View;
  contentRef?: React.Ref<HTMLDivElement>;
  /** Extra layers drawn over both images, in canvas coordinates. */
  children?: React.ReactNode;
}) => (
  <TransformComponent
    wrapperClass="h-full! w-full! cursor-grab active:cursor-grabbing"
    contentClass="bg-pixel-grid"
  >
    <div
      ref={contentRef}
      className="relative"
      style={canvasSize ? { width: canvasSize.width, height: canvasSize.height } : undefined}
    >
      <div className="absolute inset-0" style={newStyle}>
        <SnapshotFrameImage
          {...newSnapshot}
          canvasSize={canvasSize}
          overlay={{ imagePath: diffImages.newSnapshot, visible: showDiff && diffOn === "new" }}
        />
      </div>
      <div className="absolute inset-0" style={baselineStyle}>
        <SnapshotFrameImage
          {...baseline}
          canvasSize={canvasSize}
          overlay={{ imagePath: diffImages.baseline, visible: showDiff && diffOn === "baseline" }}
        />
      </div>
      {children}
    </div>
  </TransformComponent>
);

/** Shows one image and hides the other. */
const ToggleCanvas = ({ view, showDiff }: { view: View; showDiff: boolean }) => (
  <Canvas
    showDiff={showDiff}
    diffOn={view}
    baselineStyle={{ visibility: view === "baseline" ? "visible" : "hidden" }}
    newStyle={{ visibility: view === "new" ? "visible" : "hidden" }}
  />
);

/** A label pinned to the canvas, so the eye doesn't leave the image to know which side it's on. */
const ViewBadge = ({ view, className }: { view: View; className?: string }) => (
  <div
    className={cn(
      "pointer-events-none absolute top-3 left-3 rounded-md px-2 py-1 font-mono text-[11px] font-semibold shadow-sm",
      view === "baseline" ? "bg-ovr-fg text-ovr-inset" : "bg-ovr-accent text-ovr-on-accent",
      className,
    )}
  >
    {view}
  </div>
);

const DiffSwitch = ({
  showDiff,
  onChange,
  hint = "D",
}: {
  showDiff: boolean;
  onChange: (value: boolean) => void;
  hint?: string;
}) => (
  <label className="flex items-center gap-2">
    <Typography variant="caption">diff</Typography>
    <Switch checked={showDiff} onCheckedChange={onChange} />
    <KeyHint>{hint}</KeyHint>
  </label>
);

const Hint = ({ children }: { children: React.ReactNode }) => (
  <Typography variant="caption" className="ml-auto flex items-center gap-1.5 text-ovr-fg-tertiary">
    {children}
  </Typography>
);

// ---------------------------------------------------------------------------
// A. Segmented tabs, plus keyboard
// ---------------------------------------------------------------------------

const TabsWithShortcutsPrototype = () => {
  const [view, setView] = useState<View>("new");
  const [showDiff, setShowDiff] = useState(false);

  useWindowKeys({
    onKeyDown: (event) => {
      if (event.repeat) return;
      if (event.key === " ") {
        event.preventDefault();
        setView((v) => (v === "new" ? "baseline" : "new"));
      } else if (event.key === "b") setView("baseline");
      else if (event.key === "n") setView("new");
      else if (event.key === "d") setShowDiff((d) => !d);
    },
  });

  return (
    <Shell
      toolbar={
        <>
          <SegmentedTabs value={view} onValueChange={(value) => setView(value as View)}>
            <SegmentedTabsList>
              <SegmentedTabsTrigger value="baseline">
                baseline <KeyHint>B</KeyHint>
              </SegmentedTabsTrigger>
              <SegmentedTabsTrigger value="new">
                new <KeyHint>N</KeyHint>
              </SegmentedTabsTrigger>
            </SegmentedTabsList>
          </SegmentedTabs>
          <DiffSwitch showDiff={showDiff} onChange={setShowDiff} />
          <Hint>
            <KeyHint>Space</KeyHint> flip
          </Hint>
        </>
      }
      overlay={<ViewBadge view={view} />}
    >
      <ToggleCanvas view={view} showDiff={showDiff} />
    </Shell>
  );
};

// ---------------------------------------------------------------------------
// B. Tap Space to flip, hold Space to peek
// ---------------------------------------------------------------------------

const TAP_HOLD_MS = 200;

const TapOrHoldPrototype = () => {
  const [view, setView] = useState<View>("new");
  const [peeking, setPeeking] = useState(false);
  const [showDiff, setShowDiff] = useState(false);
  const pressedAt = useRef<number | null>(null);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const other = (v: View): View => (v === "new" ? "baseline" : "new");
  const shown = peeking ? other(view) : view;

  const press = () => {
    if (pressedAt.current !== null) return;
    pressedAt.current = Date.now();
    holdTimer.current = setTimeout(() => setPeeking(true), TAP_HOLD_MS);
  };
  const release = () => {
    if (pressedAt.current === null) return;
    if (holdTimer.current) clearTimeout(holdTimer.current);
    const held = Date.now() - pressedAt.current >= TAP_HOLD_MS;
    pressedAt.current = null;
    if (held) setPeeking(false);
    else setView(other);
  };

  useWindowKeys({
    onKeyDown: (event) => {
      if (event.key === " ") {
        event.preventDefault();
        if (!event.repeat) press();
      } else if (event.key === "d" && !event.repeat) setShowDiff((d) => !d);
    },
    onKeyUp: (event) => {
      if (event.key === " ") release();
    },
  });

  return (
    <Shell
      toolbar={
        <>
          <SegmentedTabs value={shown} onValueChange={(value) => setView(value as View)}>
            <SegmentedTabsList>
              <SegmentedTabsTrigger value="baseline">baseline</SegmentedTabsTrigger>
              <SegmentedTabsTrigger value="new">new</SegmentedTabsTrigger>
            </SegmentedTabsList>
          </SegmentedTabs>
          <DiffSwitch showDiff={showDiff} onChange={setShowDiff} />
          <Hint>
            <KeyHint>Space</KeyHint> tap to flip · hold to peek
          </Hint>
        </>
      }
      overlay={
        <ViewBadge
          view={shown}
          className={cn(peeking && "ring-2 ring-ovr-fg ring-offset-2 ring-offset-ovr-inset")}
        />
      }
    >
      <ToggleCanvas view={shown} showDiff={showDiff} />
    </Shell>
  );
};

// ---------------------------------------------------------------------------
// C. Cursor wipe: the divider follows the mouse, no click needed
// ---------------------------------------------------------------------------

const CursorWipePrototype = () => {
  const [fraction, setFraction] = useState(0.5);
  const [locked, setLocked] = useState(false);
  const [showDiff, setShowDiff] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);

  useWindowKeys({
    onKeyDown: (event) => {
      if (event.repeat) return;
      if (event.key === " ") {
        event.preventDefault();
        setLocked((l) => !l);
      } else if (event.key === "d") setShowDiff((d) => !d);
    },
  });

  const onPointerMove = (event: React.PointerEvent) => {
    // Hovering moves the divider; dragging (a button held) pans instead.
    if (locked || event.buttons !== 0 || !contentRef.current) return;
    const rect = contentRef.current.getBoundingClientRect();
    setFraction(Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)));
  };

  const pct = `${fraction * 100}%`;

  return (
    <Shell
      toolbar={
        <>
          <Typography variant="label">baseline ← → new</Typography>
          <DiffSwitch showDiff={showDiff} onChange={setShowDiff} />
          <Hint>
            move the mouse to wipe · drag to pan · <KeyHint>Space</KeyHint>{" "}
            {locked ? "unlock" : "lock"} divider
          </Hint>
        </>
      }
      overlay={
        <>
          <ViewBadge view="baseline" />
          <ViewBadge view="new" className="right-3 left-auto" />
        </>
      }
    >
      <div className="h-full w-full" onPointerMove={onPointerMove}>
        <Canvas
          contentRef={contentRef}
          showDiff={showDiff}
          diffOn="new"
          baselineStyle={{ clipPath: `inset(0 calc(100% - ${pct}) 0 0)` }}
        >
          <div
            className={cn(
              "pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2",
              locked ? "bg-ovr-fg" : "bg-ovr-accent",
            )}
            style={{ left: pct }}
          />
        </Canvas>
      </div>
    </Shell>
  );
};

// ---------------------------------------------------------------------------
// D. Blink: flips on its own at a set speed
// ---------------------------------------------------------------------------

const SPEEDS = [250, 500, 1000] as const;

const BlinkPrototype = () => {
  const [view, setView] = useState<View>("new");
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(500);
  const [showDiff, setShowDiff] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setView((v) => (v === "new" ? "baseline" : "new")), speed);
    return () => clearInterval(id);
  }, [playing, speed]);

  useWindowKeys({
    onKeyDown: (event) => {
      if (event.repeat) return;
      if (event.key === " ") {
        event.preventDefault();
        setPlaying((p) => !p);
      } else if (event.key === "d") setShowDiff((d) => !d);
    },
  });

  return (
    <Shell
      toolbar={
        <>
          <Button variant="outline" color="neutral" size="sm" onClick={() => setPlaying((p) => !p)}>
            {playing ? "pause" : "play"} <KeyHint>Space</KeyHint>
          </Button>
          <SegmentedTabs
            value={String(speed)}
            onValueChange={(value) => setSpeed(Number(value) as (typeof SPEEDS)[number])}
          >
            <SegmentedTabsList>
              {SPEEDS.map((ms) => (
                <SegmentedTabsTrigger key={ms} value={String(ms)}>
                  {ms}ms
                </SegmentedTabsTrigger>
              ))}
            </SegmentedTabsList>
          </SegmentedTabs>
          <DiffSwitch showDiff={showDiff} onChange={setShowDiff} />
        </>
      }
      overlay={<ViewBadge view={view} />}
    >
      <ToggleCanvas view={view} showDiff={showDiff} />
    </Shell>
  );
};

// ---------------------------------------------------------------------------
// E. Onion skin: baseline over new at a chosen opacity
// ---------------------------------------------------------------------------

const OnionSkinPrototype = () => {
  const [opacity, setOpacity] = useState(0.5);
  const [showDiff, setShowDiff] = useState(false);

  useWindowKeys({
    onKeyDown: (event) => {
      if (event.key === "ArrowLeft") setOpacity((o) => Math.min(1, o + 0.1));
      else if (event.key === "ArrowRight") setOpacity((o) => Math.max(0, o - 0.1));
      else if (event.key === "d" && !event.repeat) setShowDiff((d) => !d);
    },
  });

  return (
    <Shell
      toolbar={
        <>
          <label className="flex items-center gap-2">
            <Typography variant="caption">baseline</Typography>
            <input
              type="range"
              aria-label="blend"
              min={0}
              max={1}
              step={0.01}
              value={1 - opacity}
              onChange={(event) => setOpacity(1 - Number(event.target.value))}
              className="w-48 accent-[var(--color-ovr-accent)]"
            />
            <Typography variant="caption">new</Typography>
          </label>
          <DiffSwitch showDiff={showDiff} onChange={setShowDiff} />
          <Hint>
            <KeyHint>←</KeyHint>
            <KeyHint>→</KeyHint> blend
          </Hint>
        </>
      }
    >
      <Canvas showDiff={showDiff} diffOn="new" baselineStyle={{ opacity }} />
    </Shell>
  );
};

// ---------------------------------------------------------------------------
// F. One flip button: click it again and again without moving the mouse
// ---------------------------------------------------------------------------

const FlipButtonPrototype = () => {
  const [view, setView] = useState<View>("new");
  const [showDiff, setShowDiff] = useState(false);
  const flip = () => setView((v) => (v === "new" ? "baseline" : "new"));

  useWindowKeys({
    onKeyDown: (event) => {
      if (event.repeat) return;
      // A focused button already flips on Space; only handle it when focus is elsewhere.
      if (event.key === " " && !(event.target instanceof HTMLButtonElement)) {
        event.preventDefault();
        flip();
      } else if (event.key === "d") setShowDiff((d) => !d);
    },
  });

  return (
    <Shell
      toolbar={
        <>
          <Button
            variant="outline"
            color="neutral"
            size="sm"
            onClick={flip}
            aria-label={`showing ${view}, flip to ${view === "new" ? "baseline" : "new"}`}
            // Fixed width, so the button doesn't move out from under the cursor when the label changes.
            className="w-36 justify-between"
          >
            <Icon icon={RefreshCwIcon} size={12} />
            <span className="flex-1 text-left">{view}</span>
            <KeyHint>Space</KeyHint>
          </Button>
          <DiffSwitch showDiff={showDiff} onChange={setShowDiff} />
        </>
      }
      overlay={<ViewBadge view={view} />}
    >
      <ToggleCanvas view={view} showDiff={showDiff} />
    </Shell>
  );
};

// ---------------------------------------------------------------------------
// Gestures on the image
// ---------------------------------------------------------------------------

/** How long a still press lasts before it counts as a hold rather than a click. */
const HOLD_MS = 150;
/** How far the pointer can move and still count as a click or hold, not a pan. */
const MOVE_SLOP_PX = 4;

/**
 * Tells a click, a hold and a drag apart on the canvas, the way touch apps tell a tap, a long
 * press and a drag apart. A drag is left to the pan.
 */
const useImageGesture = ({
  onTap,
  onHoldStart,
  onHoldEnd,
}: {
  onTap?: () => void;
  onHoldStart?: () => void;
  onHoldEnd?: () => void;
}) => {
  const press = useRef<{ x: number; y: number; held: boolean; moved: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clear = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  const end = (completed: boolean) => {
    const current = press.current;
    press.current = null;
    clear();
    if (!current) return;
    if (current.held) onHoldEnd?.();
    else if (completed && !current.moved) onTap?.();
  };

  return {
    onPointerDown: (event: React.PointerEvent) => {
      if (event.button !== 0) return;
      press.current = { x: event.clientX, y: event.clientY, held: false, moved: false };
      if (onHoldStart) {
        timer.current = setTimeout(() => {
          if (press.current && !press.current.moved) {
            press.current.held = true;
            onHoldStart();
          }
        }, HOLD_MS);
      }
    },
    onPointerMove: (event: React.PointerEvent) => {
      const current = press.current;
      if (!current || current.held || current.moved) return;
      if (Math.hypot(event.clientX - current.x, event.clientY - current.y) > MOVE_SLOP_PX) {
        current.moved = true;
        clear();
      }
    },
    onPointerUp: () => end(true),
    onPointerCancel: () => end(false),
    onPointerLeave: () => end(false),
  };
};

/** Holding Space shows the other side while held; a tap flips, if onTap is given. */
const useSpaceKey = ({
  onTap,
  onHoldStart,
  onHoldEnd,
}: {
  onTap?: () => void;
  onHoldStart?: () => void;
  onHoldEnd?: () => void;
}) => {
  const pressedAt = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);

  useWindowKeys({
    onKeyDown: (event) => {
      if (event.key !== " ") return;
      event.preventDefault();
      if (event.repeat || pressedAt.current !== null) return;
      pressedAt.current = Date.now();
      // Without a tap action, Space is a pure hold: show the other side at once.
      if (!onTap) {
        held.current = true;
        onHoldStart?.();
        return;
      }
      timer.current = setTimeout(() => {
        held.current = true;
        onHoldStart?.();
      }, HOLD_MS);
    },
    onKeyUp: (event) => {
      if (event.key !== " " || pressedAt.current === null) return;
      if (timer.current) clearTimeout(timer.current);
      pressedAt.current = null;
      if (held.current) {
        held.current = false;
        onHoldEnd?.();
      } else onTap?.();
    },
  });
};

const other = (view: View): View => (view === "new" ? "baseline" : "new");

/** Says which side is showing. Read-only: switching happens on the image. */
const SideIndicator = ({ view }: { view: View }) => (
  <div className="flex items-center gap-2" role="status" aria-label={`showing ${view}`}>
    {(["baseline", "new"] as const).map((side) => (
      <span
        key={side}
        className={cn(
          "flex items-center gap-1.5 font-mono text-[11px] font-medium transition-colors",
          side === view ? "text-ovr-fg" : "text-ovr-fg-tertiary",
        )}
      >
        <span
          className={cn(
            "size-1.5 rounded-full",
            side === view ? (side === "baseline" ? "bg-ovr-fg" : "bg-ovr-accent") : "bg-ovr-border",
          )}
        />
        {side}
      </span>
    ))}
  </div>
);

const useDiffKey = (setShowDiff: React.Dispatch<React.SetStateAction<boolean>>) =>
  useWindowKeys({
    onKeyDown: (event) => {
      if (event.key === "d" && !event.repeat) setShowDiff((d) => !d);
    },
  });

// ---------------------------------------------------------------------------
// G. Hold to peek: new by default, hold on the image (or Space) to see baseline
// ---------------------------------------------------------------------------

const HoldToPeekPrototype = () => {
  const [peeking, setPeeking] = useState(false);
  const [showDiff, setShowDiff] = useState(false);
  const view: View = peeking ? "baseline" : "new";

  const hold = { onHoldStart: () => setPeeking(true), onHoldEnd: () => setPeeking(false) };
  const gesture = useImageGesture(hold);
  useSpaceKey(hold);
  useDiffKey(setShowDiff);

  return (
    <Shell
      panningDisabled={peeking}
      toolbar={
        <>
          <SideIndicator view={view} />
          <DiffSwitch showDiff={showDiff} onChange={setShowDiff} />
          <Hint>
            hold the image or <KeyHint>Space</KeyHint> to see baseline · drag to pan
          </Hint>
        </>
      }
      overlay={<ViewBadge view={view} />}
    >
      <div className="h-full w-full" {...gesture}>
        <ToggleCanvas view={view} showDiff={showDiff} />
      </div>
    </Shell>
  );
};

// ---------------------------------------------------------------------------
// H. Click to flip: click the image (or tap Space) to switch sides and stay
// ---------------------------------------------------------------------------

const ClickToFlipPrototype = () => {
  const [view, setView] = useState<View>("new");
  const [showDiff, setShowDiff] = useState(false);
  const flip = () => setView(other);

  const gesture = useImageGesture({ onTap: flip });
  useSpaceKey({ onTap: flip });
  useDiffKey(setShowDiff);

  return (
    <Shell
      toolbar={
        <>
          <SideIndicator view={view} />
          <DiffSwitch showDiff={showDiff} onChange={setShowDiff} />
          <Hint>
            click the image or <KeyHint>Space</KeyHint> to flip · drag to pan
          </Hint>
        </>
      }
      overlay={<ViewBadge view={view} />}
    >
      <div className="h-full w-full" {...gesture}>
        <ToggleCanvas view={view} showDiff={showDiff} />
      </div>
    </Shell>
  );
};

// ---------------------------------------------------------------------------
// I. Both: click (or tap Space) flips and stays, hold peeks at the other side
// ---------------------------------------------------------------------------

const ClickOrHoldPrototype = () => {
  const [view, setView] = useState<View>("new");
  const [peeking, setPeeking] = useState(false);
  const [showDiff, setShowDiff] = useState(false);
  const shown = peeking ? other(view) : view;

  const actions = {
    onTap: () => setView(other),
    onHoldStart: () => setPeeking(true),
    onHoldEnd: () => setPeeking(false),
  };
  const gesture = useImageGesture(actions);
  useSpaceKey(actions);
  useDiffKey(setShowDiff);

  return (
    <Shell
      panningDisabled={peeking}
      toolbar={
        <>
          <SideIndicator view={shown} />
          <DiffSwitch showDiff={showDiff} onChange={setShowDiff} />
          <Hint>
            click or <KeyHint>Space</KeyHint> to flip · hold to peek · drag to pan
          </Hint>
        </>
      }
      overlay={<ViewBadge view={shown} />}
    >
      <div className="h-full w-full" {...gesture}>
        <ToggleCanvas view={shown} showDiff={showDiff} />
      </div>
    </Shell>
  );
};

// ---------------------------------------------------------------------------

const meta: Meta = {
  title: "Web/Prototypes/SnapshotZoomCompare",
  tags: ["!autodocs"],
  parameters: {
    layout: "fullscreen",
    // Design prototypes: don't capture them for visual regression.
    ovr: { skip: true },
  },
};

export default meta;
type Story = StoryObj;

/** Today's tabs, plus Space to flip, B/N to pick a side, D for the diff, and a label on the image. */
export const A_TabsWithShortcuts: Story = { render: () => <TabsWithShortcutsPrototype /> };

/** Tap Space to flip for good; hold it to see the other side only while held. */
export const B_TapOrHold: Story = { render: () => <TapOrHoldPrototype /> };

/** The divider between baseline (left) and new (right) follows the mouse; drag still pans. */
export const C_CursorWipe: Story = { render: () => <CursorWipePrototype /> };

/** Flips between the two on a timer, with play/pause and speed. */
export const D_Blink: Story = { render: () => <BlinkPrototype /> };

/** Baseline drawn over new, faded with a slider or the arrow keys. */
export const E_OnionSkin: Story = { render: () => <OnionSkinPrototype /> };

/** A single button showing the current side; each click flips to the other. */
export const F_FlipButton: Story = { render: () => <FlipButtonPrototype /> };

/** Shows new; hold still on the image, or hold Space, to see baseline until you let go. */
export const G_HoldToPeek: Story = { render: () => <HoldToPeekPrototype /> };

/** Click the image, or tap Space, to flip to the other side and stay there. */
export const H_ClickToFlip: Story = { render: () => <ClickToFlipPrototype /> };

/** A click or a tap of Space flips and stays; holding either shows the other side until let go. */
export const I_ClickOrHold: Story = { render: () => <ClickOrHoldPrototype /> };
