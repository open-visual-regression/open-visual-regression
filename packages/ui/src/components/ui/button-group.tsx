import { cn } from "../../lib/utils";

const ButtonGroup = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div
    role="group"
    data-slot="button-group"
    className={cn(
      "flex w-fit items-stretch *:focus-visible:relative *:focus-visible:z-10 [&>[data-slot]:has(~[data-slot])]:rounded-r-none [&>[data-slot]~[data-slot]]:rounded-l-none [&>[data-slot]~[data-slot]]:border-l-0",
      className,
    )}
    {...props}
  />
);

export { ButtonGroup };
