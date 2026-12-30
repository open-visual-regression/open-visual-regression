import type { LucideIcon } from "lucide-react";
export {
  ArrowLeftFromLineIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowRightToLineIcon,
  ArrowDownWideNarrowIcon,
  ArrowUpNarrowWideIcon,
  FastForwardIcon,
  BoxIcon,
  CameraIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  CornerLeftUpIcon,
  EllipsisIcon,
  FolderIcon,
  GitBranchIcon,
  GitCommitHorizontalIcon,
  ExternalLinkIcon,
  EyeIcon,
  EyeOffIcon,
  GlobeIcon,
  HourglassIcon,
  InfoIcon,
  KeyRoundIcon,
  ListFilterIcon,
  LogOutIcon,
  MailIcon,
  Maximize2Icon,
  MenuIcon,
  MilestoneIcon,
  MinusIcon,
  MonitorIcon,
  SearchIcon,
  SettingsIcon,
  SnowflakeIcon,
  PlayIcon,
  PlusIcon,
  CircleSlash2Icon,
  RefreshCwIcon,
  SmartphoneIcon,
  TabletIcon,
  TimerIcon,
  TriangleAlertIcon,
  UserIcon,
  UsersIcon,
  XIcon,
  ScanIcon,
  ZoomInIcon,
} from "lucide-react";

type IconProps = React.SVGProps<SVGSVGElement> & {
  icon: LucideIcon;
  size?: number;
};

const Icon = ({ icon: LucideIconComponent, size = 16, ...props }: IconProps) => (
  <LucideIconComponent
    width={size}
    height={size}
    strokeWidth={1.5}
    strokeLinecap="square"
    strokeLinejoin="miter"
    {...props}
  />
);

export { Icon };
export type { IconProps, LucideIcon };
