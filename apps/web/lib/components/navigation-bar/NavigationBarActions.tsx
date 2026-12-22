import { UserAvatar } from "./UserAvatar";

type NavigationBarActionsProps = {
  userName: string;
  userImage?: string | null;
  signOutUrl?: string;
};

const NavigationBarActions = ({ userName, userImage, signOutUrl }: NavigationBarActionsProps) => (
  <div className="flex items-center gap-1 shrink-0">
    <UserAvatar name={userName} image={userImage} signOutUrl={signOutUrl} />
  </div>
);

export { NavigationBarActions };
export type { NavigationBarActionsProps };
