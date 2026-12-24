type OverviewPageShellProps = {
  heading: React.ReactNode;
  stats: React.ReactNode;
  links: React.ReactNode;
  carousels?: React.ReactNode;
};

export const OverviewPageShell = ({ heading, stats, links, carousels }: OverviewPageShellProps) => (
  <div className="flex flex-col gap-6">
    {heading}
    {stats}
    {links}
    {carousels}
  </div>
);
