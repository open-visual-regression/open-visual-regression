"use client";

import { useRouter } from "next/navigation";

import { Dialog, DialogContent } from "@ovr/ui/components/dialog";

import type { ApiKeyScope } from "../scope";
import { CreateApiKeyModalForm } from "./CreateApiKeyModalForm";

type CreateApiKeyModalProps = {
  scope: ApiKeyScope;
  children: React.ReactNode;
};

export const CreateApiKeyModal = ({ scope, children }: CreateApiKeyModalProps) => {
  const router = useRouter();

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      router.refresh();
    }
  };

  return (
    <Dialog onOpenChange={handleOpenChange}>
      {children}
      <DialogContent>
        <CreateApiKeyModalForm scope={scope} />
      </DialogContent>
    </Dialog>
  );
};
