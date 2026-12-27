import { type BuildStatus, type BuildType } from "@ovr/api/contracts/builds";
import { StatusBadge, type StatusBadgeProps } from "@ovr/ui/components/status-badge";

import { getBuildMediaType } from "@/lib/utils/mediaType";

const VIDEO_STATUS_LABELS: Partial<Record<BuildStatus, string>> = {
  unchanged: "passed",
  error: "failed",
};

const BUILD_STATUS_BADGE: Record<
  BuildStatus,
  Pick<StatusBadgeProps, "color" | "icon"> & { label: string }
> = {
  queued: { color: "gray", icon: "queued", label: "queued" },
  processing: { color: "purple", icon: "processing", label: "processing" },
  needs_review: { color: "amber", icon: "needs_review", label: "needs review" },
  unchanged: { color: "blue", icon: "unchanged", label: "unchanged" },
  auto_approved: { color: "green", icon: "auto_approved", label: "auto approved" },
  approved: { color: "green", icon: "approved", label: "approved" },
  rejected: { color: "red", icon: "rejected", label: "rejected" },
  error: { color: "red", icon: "error", label: "error" },
  canceled: { color: "gray", icon: "canceled", label: "canceled" },
};

export const BUILD_STATUS_BORDER_CLASS: Record<BuildStatus, string> = {
  queued: "border-ovr-gray",
  processing: "border-ovr-purple",
  needs_review: "border-ovr-accent",
  unchanged: "border-ovr-blue",
  auto_approved: "border-ovr-green",
  approved: "border-ovr-green",
  rejected: "border-ovr-remove",
  error: "border-ovr-remove",
  canceled: "border-ovr-gray",
};

export const getBuildStatusLabel = (status: BuildStatus): string =>
  BUILD_STATUS_BADGE[status].label;

type BuildStatusBadgeProps = {
  status: BuildStatus;
  buildType: BuildType;
  size?: StatusBadgeProps["size"];
  className?: string;
};

export const BuildStatusBadge = ({ status, buildType, size, className }: BuildStatusBadgeProps) => {
  const { color, icon, label } = BUILD_STATUS_BADGE[status];
  return (
    <StatusBadge variant="outline" color={color} icon={icon} size={size} className={className}>
      {(getBuildMediaType(buildType) === "video" ? VIDEO_STATUS_LABELS[status] : undefined) ??
        label}
    </StatusBadge>
  );
};

type BuildStatusStripeProps = { status: BuildStatus };

export const BuildStatusStripe = ({ status }: BuildStatusStripeProps) => {
  switch (status) {
    case "queued":
    case "canceled":
      return <div className="absolute inset-0 bg-ovr-gray" />;
    case "processing":
      return <div className="absolute inset-0 bg-ovr-purple" />;
    case "needs_review":
      return <div className="absolute inset-0 bg-ovr-accent" />;
    case "unchanged":
      return <div className="absolute inset-0 bg-ovr-blue" />;
    case "auto_approved":
      return <div className="absolute inset-0 bg-ovr-green" />;
    case "approved":
      return <div className="absolute inset-0 bg-ovr-green" />;
    case "rejected":
    case "error":
      return <div className="absolute inset-0 bg-ovr-remove" />;
  }
};
