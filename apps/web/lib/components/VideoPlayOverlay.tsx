import { Icon, PlayIcon } from "@ovr/ui/components/icon";

export const VideoPlayOverlay = () => (
  <div className="absolute inset-0 flex items-center justify-center" aria-hidden>
    <span className="flex size-10 items-center justify-center rounded-full border border-ovr-border bg-ovr-elevated">
      <Icon icon={PlayIcon} size={16} />
    </span>
  </div>
);
