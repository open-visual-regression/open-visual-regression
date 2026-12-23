import { UserAvatar } from "./UserAvatar";

type NavigationBarActionsProps = {
  userName: string;
  userImage?: string | null;
};

const NavigationBarActions = ({ userName, userImage }: NavigationBarActionsProps) => (
  <div className="flex items-center gap-1 shrink-0">
    <UserAvatar name={userName} image={userImage} />
  </div>
);

export { NavigationBarActions };
export type { NavigationBarActionsProps };
