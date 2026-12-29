type BuildPageShellProps = {
  header: React.ReactNode;
  filters: React.ReactNode;
  search: React.ReactNode;
  sort: React.ReactNode;
  grid: React.ReactNode;
};

export const BuildPageShell = ({ header, filters, search, sort, grid }: BuildPageShellProps) => (
  <div className="flex flex-col gap-6">
    {header}
    <div className="flex flex-wrap items-center justify-between gap-3">
      {filters}
      <div className="flex min-w-0 flex-1 items-center gap-2 lg:ml-auto lg:flex-none">
        {search}
        {sort}
      </div>
    </div>
    {grid}
  </div>
);
