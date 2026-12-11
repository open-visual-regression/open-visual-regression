type OverviewPageShellProps = {
  heading: React.ReactNode;
  links: React.ReactNode;
  carousels?: React.ReactNode;
};

export const OverviewPageShell = ({ heading, links, carousels }: OverviewPageShellProps) => (
  <div className="flex flex-col gap-6">
    {heading}
    {links}
    {carousels}
  </div>
);
