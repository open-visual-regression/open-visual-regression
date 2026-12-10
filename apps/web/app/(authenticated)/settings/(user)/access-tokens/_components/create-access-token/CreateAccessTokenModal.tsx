"use client";

import { useRouter } from "next/navigation";

import { Dialog, DialogContent } from "@ovr/ui/components/dialog";

import { CreateAccessTokenModalForm } from "./CreateAccessTokenModalForm";

type CreateAccessTokenModalProps = {
  // Everything the dialog should outlive. Put the whole access tokens section here, not just a
  // trigger: creating a token can re-render the page, and the dialog must stay mounted when the
  // empty state that held one of its triggers is swapped for the table.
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
