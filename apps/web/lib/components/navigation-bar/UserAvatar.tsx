"use client";

import Link from "next/link";

import { Button } from "@ovr/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@ovr/ui/components/dropdown-menu";
import { Icon, LogOutIcon, SettingsIcon } from "@ovr/ui/components/icon";

import { authClient } from "@/lib/auth/client";
import { Avatar } from "@/lib/components/avatar/Avatar";

type UserAvatarProps = {
  name: string;
  image?: string | null;
  signOutUrl?: string;
};

const UserAvatar = ({ name, image, signOutUrl = "/login" }: UserAvatarProps) => {
  const handleSignOut = async () => {
    await authClient.signOut({
      fetchOptions: {
        onSuccess: () => {
          window.location.href = signOutUrl;
        },
        onError: () => {
          window.location.href = signOutUrl;
        },
      },
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            color="neutral"
            className="size-7 rounded-sm p-0"
            aria-label={`User menu for ${name}`}
          />
        }
      >
        <Avatar name={name} image={image} className="size-full rounded-none border-0" />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="bottom" align="end">
        <DropdownMenuItem render={<Link href="/settings" />}>
          <Icon icon={SettingsIcon} size={14} />
          settings
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={handleSignOut}>
          <Icon icon={LogOutIcon} size={14} />
          sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export { UserAvatar };
export type { UserAvatarProps };
