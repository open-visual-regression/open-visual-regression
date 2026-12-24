type OverviewPageShellProps = {
  heading: React.ReactNode;
  links: React.ReactNode;
  charts: React.ReactNode;
  carousels?: React.ReactNode;
};

export const OverviewPageShell = ({
  heading,
  links,
  charts,
  carousels,
}: OverviewPageShellProps) => (
  <div className="flex flex-col gap-6">
    {heading}
    {links}
    <div className="grid grid-cols-1 gap-3 empty:hidden lg:grid-cols-2">{charts}</div>
    {carousels}
  </div>
);
