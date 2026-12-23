"use client";

import { createContext, useContext, useState } from "react";

export type SnapshotZoomView = "baseline" | "new";

type SnapshotZoom = {
  open: boolean;
  setOpen: (open: boolean) => void;
  view: SnapshotZoomView;
  setView: (view: SnapshotZoomView) => void;
};

const SnapshotZoomContext = createContext<SnapshotZoom | null>(null);

type SnapshotZoomProviderProps = { children: React.ReactNode };

export const SnapshotZoomProvider = ({ children }: SnapshotZoomProviderProps) => {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<SnapshotZoomView>("new");

  return (
    <SnapshotZoomContext.Provider value={{ open, setOpen, view, setView }}>
      {children}
    </SnapshotZoomContext.Provider>
  );
};

export const useSnapshotZoom = () => {
  const context = useContext(SnapshotZoomContext);

  if (!context) {
    throw new Error("useSnapshotZoom must be used within a SnapshotZoomProvider");
  }

  return context;
};
