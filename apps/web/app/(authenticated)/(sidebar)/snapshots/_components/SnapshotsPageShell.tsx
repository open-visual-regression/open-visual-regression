type SnapshotsPageShellProps = {
  heading: React.ReactNode;
  filters: React.ReactNode;
  search: React.ReactNode;
  sort: React.ReactNode;
  content: React.ReactNode;
};

export const SnapshotsPageShell = ({
  heading,
  filters,
  search,
  sort,
  content,
}: SnapshotsPageShellProps) => (
  <div className="flex flex-col gap-3">
    {heading}
    <div className="flex flex-wrap items-center justify-between gap-3">
      {filters}
      <div className="flex min-w-0 flex-1 items-center gap-2 lg:ml-auto lg:flex-none">
        {search}
        {sort}
      </div>
    </div>
    {content}
  </div>
);
