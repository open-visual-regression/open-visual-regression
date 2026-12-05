"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { onSuccess } from "@orpc/client";
import { useServerAction } from "@orpc/react/hooks";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";

import type { StatusCheckSettings } from "@ovr/api/contracts/settings";
import { Button } from "@ovr/ui/components/button";
import { Card, CardContent, CardFooter } from "@ovr/ui/components/card";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@ovr/ui/components/field";
import { CheckIcon, Icon } from "@ovr/ui/components/icon";
import { Input } from "@ovr/ui/components/input";
import { Skeleton } from "@ovr/ui/components/skeleton";
import { Switch } from "@ovr/ui/components/switch";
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
    control,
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
    toast.success(
      formValues.combined
        ? "builds now report to one status check per commit"
        : "each project now posts its own status check",
    );
  };

  const isSubmitting = status === "pending";

  return (
    <form aria-label="status checks" onSubmit={handleSubmit(handleFormSubmit)} noValidate>
      <Card size="default" className="w-full md:w-2/3 lg:w-1/2">
        <CardContent className="flex flex-col gap-5">
          <Field orientation="horizontal">
            <Controller
              control={control}
              name="combined"
              render={({ field }) => (
                <Switch
                  id="combined"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  aria-describedby="combined-description"
                />
              )}
            />
            <FieldContent>
              <FieldLabel htmlFor="combined">combine status checks</FieldLabel>
              <FieldDescription id="combined-description">
                post one status check per commit for every project&apos;s builds, instead of one per
                project. it stays pending until ci runs{" "}
                <code>ovr commits finalize --commit &lt;sha&gt;</code> after its uploads, so add
                that step before you turn this on.
              </FieldDescription>
            </FieldContent>
          </Field>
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
                the name pull requests show it under, and the one to require in branch protection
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

/** Mirrors the form part for part (switch row with its description, check name, save button). */
export const StatusChecksFormSkeleton = () => (
  <Card size="default" aria-hidden className="w-full md:w-2/3 lg:w-1/2">
    <CardContent className="flex flex-col gap-5">
      <Field orientation="horizontal">
        <Skeleton className="h-4 w-7 rounded-lg" />
        <FieldContent>
          <FieldLabel>combine status checks</FieldLabel>
          <Skeleton className="h-16 w-full" />
        </FieldContent>
      </Field>
      <FieldGroup>
        <Field>
          <FieldLabel>check name</FieldLabel>
          <Skeleton className="h-8 w-full rounded-lg" />
          <Skeleton className="h-3 w-2/3" />
        </Field>
      </FieldGroup>
    </CardContent>
    <CardFooter className="flex flex-row justify-end">
      <Skeleton className="h-8 w-32 rounded-lg" />
    </CardFooter>
  </Card>
);
