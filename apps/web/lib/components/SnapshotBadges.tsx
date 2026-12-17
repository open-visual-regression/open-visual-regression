type SnapshotBadgesProps = {
  children: React.ReactNode;
};

export const SnapshotBadges = ({ children }: SnapshotBadgesProps) => (
  <div className="flex flex-wrap justify-end gap-1">{children}</div>
);
