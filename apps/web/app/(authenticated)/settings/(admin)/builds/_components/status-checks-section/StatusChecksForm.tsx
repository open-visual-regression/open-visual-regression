"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { onSuccess } from "@orpc/client";
import { useServerAction } from "@orpc/react/hooks";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";

import type { StatusCheckSettings } from "@ovr/api/contracts/settings";
import { Button } from "@ovr/ui/components/button";
import { Card, CardContent, CardFooter } from "@ovr/ui/components/card";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@ovr/ui/components/field";
import { CheckIcon, Icon } from "@ovr/ui/components/icon";
import { Input } from "@ovr/ui/components/input";
import { Skeleton } from "@ovr/ui/components/skeleton";
import { toast } from "@ovr/ui/components/toast";

import { serverClient } from "@/lib/router";

import { statusChecksFormSchema, type StatusChecksFormValues } from "./schema";

export type StatusChecksFormProps = {
  settings: StatusCheckSettings;
};

export const StatusChecksForm = ({ settings }: StatusChecksFormProps) => {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<StatusChecksFormValues>({
    resolver: zodResolver(statusChecksFormSchema),
    defaultValues: settings,
  });

  const { execute, status } = useServerAction(serverClient.settings.updateStatusCheckSettings, {
    interceptors: [
      onSuccess(() => {
        router.refresh();
      }),
    ],
  });

  const handleFormSubmit = async (formValues: StatusChecksFormValues) => {
    const [error] = await execute(formValues);

    if (error) {
      setError("root", { message: error.message });
      return;
    }

    reset(formValues);
    toast.success("status check name saved");
  };

  const isSubmitting = status === "pending";

  return (
    <form aria-label="status checks" onSubmit={handleSubmit(handleFormSubmit)} noValidate>
      <Card size="default" className="w-full md:w-2/3 lg:w-1/2">
        <CardContent className="flex flex-col gap-5">
          <FieldGroup>
            <Field data-invalid={!!errors.context}>
              <FieldLabel htmlFor="context">check name</FieldLabel>
              <Input
                id="context"
                aria-invalid={!!errors.context}
                aria-describedby="context-description"
                {...register("context")}
              />
              <FieldDescription id="context-description">
                the name pull requests show the combined status check under, and the one to require
                in branch protection. projects report to it once it&apos;s turned on in their
                settings.
              </FieldDescription>
              <FieldError errors={[errors.context]} />
            </Field>
          </FieldGroup>
          <FieldError errors={[errors.root]} />
        </CardContent>
        <CardFooter className="flex flex-row justify-end">
          <Button type="submit" disabled={isSubmitting}>
            <Icon icon={CheckIcon} />
            {isSubmitting ? "saving..." : "save changes"}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
};

/** Mirrors the form part for part (check name, save button). */
export const StatusChecksFormSkeleton = () => (
  <Card size="default" aria-hidden className="w-full md:w-2/3 lg:w-1/2">
    <CardContent className="flex flex-col gap-5">
      <FieldGroup>
        <Field>
          <FieldLabel>check name</FieldLabel>
          <Skeleton className="h-8 w-full rounded-lg" />
          <Skeleton className="h-8 w-full" />
        </Field>
      </FieldGroup>
    </CardContent>
    <CardFooter className="flex flex-row justify-end">
      <Skeleton className="h-8 w-32 rounded-lg" />
    </CardFooter>
  </Card>
);
