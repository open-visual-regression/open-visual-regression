"use client";

import { onFinish } from "@orpc/client";
import { useServerAction } from "@orpc/react/hooks";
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

import { Avatar } from "@/lib/components/avatar/Avatar";
import { serverClient } from "@/lib/router";

type UserAvatarProps = {
  name: string;
  image?: string | null;
  signOutUrl?: string;
};

const UserAvatar = ({ name, image, signOutUrl = "/login" }: UserAvatarProps) => {
  const { execute: signOut } = useServerAction(serverClient.auth.signOut, {
    interceptors: [
      onFinish(() => {
        window.location.href = signOutUrl;
      }),
    ],
  });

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
        <DropdownMenuItem onClick={() => signOut()}>
          <Icon icon={LogOutIcon} size={14} />
          sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export { UserAvatar };
export type { UserAvatarProps };
