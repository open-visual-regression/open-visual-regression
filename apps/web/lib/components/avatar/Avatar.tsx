import { cn } from "@ovr/ui/lib/utils";

import { Image } from "@/lib/components/image/Image";
import { getMonogram } from "@/lib/utils/monogram";

type AvatarProps = {
  name: string;
  image?: string | null;
  className?: string;
};

const Avatar = ({ name, image, className }: AvatarProps) => {
  const monogram = getMonogram(name);

  return (
    <span
      className={cn(
        "relative flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-ovr-border text-badge font-semibold uppercase",
        className,
      )}
    >
      {image ? (
        <Image
          src={image}
          alt={name}
          referrerPolicy="no-referrer"
          className="size-full object-cover"
          errorFallback={monogram}
        />
      ) : (
        monogram
      )}
    </span>
  );
};

export { Avatar };
export type { AvatarProps };
