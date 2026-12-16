"use client";

import { useRouter } from "next/navigation";

import { Dialog, DialogContent } from "@ovr/ui/components/dialog";

import { CreateApiKeyModalForm } from "./CreateApiKeyModalForm";

type CreateApiKeyModalProps = {
  children: React.ReactNode;
};

export const CreateApiKeyModal = ({ children }: CreateApiKeyModalProps) => {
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
        <CreateApiKeyModalForm />
      </DialogContent>
    </Dialog>
  );
};
