"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import { orpc } from "./client";

export const useUsersRefresh = (): (() => void) => {
  const queryClient = useQueryClient();

  return useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: orpc.users.key() });
  }, [queryClient]);
};
