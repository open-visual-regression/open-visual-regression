import Markdown, { type Components } from "react-markdown";

import type { AnnouncementBanner as AnnouncementBannerSettings } from "@ovr/api/contracts/settings";
import { Banner, BannerLink, BannerMessage } from "@ovr/ui/components/banner";
import { Icon, InfoIcon } from "@ovr/ui/components/icon";

import { isAllowedLinkUrl } from "@/lib/announcements/links";

const components: Components = {
  a: ({ href, children }) =>
    href ? (
      <BannerLink href={href} target="_blank" rel="noopener noreferrer">
        {children}
      </BannerLink>
    ) : (
      <>{children}</>
    ),
};

/** Drops any link that isn't http or https, so it renders as plain text. */
const urlTransform = (url: string) => (isAllowedLinkUrl(url) ? url : null);

type AnnouncementBannerProps = {
  banner: AnnouncementBannerSettings;
};

export const AnnouncementBanner = ({ banner }: AnnouncementBannerProps) => {
  const message = banner.message.trim();

  if (!banner.enabled || !message) {
    return null;
  }

  return (
    <Banner color="blue">
      <Icon icon={InfoIcon} />
      <BannerMessage>
        <Markdown
          allowedElements={["a"]}
          unwrapDisallowed
          skipHtml
          urlTransform={urlTransform}
          components={components}
        >
          {message}
        </Markdown>
      </BannerMessage>
    </Banner>
  );
};
