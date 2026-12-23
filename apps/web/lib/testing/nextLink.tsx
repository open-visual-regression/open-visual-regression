import type { ComponentProps, MouseEvent } from "react";

const NextLinkStub = ({ href, children, onClick, ...props }: ComponentProps<"a">) => (
  <a
    {...props}
    href={href}
    onClick={(event: MouseEvent<HTMLAnchorElement>) => {
      onClick?.(event);
      event.preventDefault();
    }}
  >
    {children}
  </a>
);

export default NextLinkStub;
