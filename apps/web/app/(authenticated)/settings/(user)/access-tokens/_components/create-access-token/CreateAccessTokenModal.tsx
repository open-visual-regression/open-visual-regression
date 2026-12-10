"use client";

import { useRouter } from "next/navigation";

import { Dialog, DialogContent } from "@ovr/ui/components/dialog";

import { CreateAccessTokenModalForm } from "./CreateAccessTokenModalForm";

type CreateAccessTokenModalProps = {
  children: React.ReactNode;
};

export const CreateAccessTokenModal = ({ children }: CreateAccessTokenModalProps) => {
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
        <CreateAccessTokenModalForm />
      </DialogContent>
    </Dialog>
  );
};
