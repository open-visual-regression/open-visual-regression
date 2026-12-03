"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { onSuccess } from "@orpc/client";
import { useServerAction } from "@orpc/react/hooks";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";

import {
  ANNOUNCEMENT_MESSAGE_MAX_LENGTH,
  type AnnouncementBanner as AnnouncementBannerSettings,
} from "@ovr/api/contracts/settings";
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
import { Skeleton } from "@ovr/ui/components/skeleton";
import { Switch } from "@ovr/ui/components/switch";
import { Textarea } from "@ovr/ui/components/textarea";
import { toast } from "@ovr/ui/components/toast";
import { cn } from "@ovr/ui/lib/utils";

import { serverClient } from "@/lib/router";

import { announcementBannerFormSchema, type AnnouncementBannerFormValues } from "./schema";

export type AnnouncementBannerFormProps = {
  banner: AnnouncementBannerSettings;
};

export const AnnouncementBannerForm = ({ banner }: AnnouncementBannerFormProps) => {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    control,
    setError,
    reset,
    formState: { errors },
  } = useForm<AnnouncementBannerFormValues>({
    resolver: zodResolver(announcementBannerFormSchema),
    defaultValues: banner,
  });

  // Counts what will be saved, since the message is trimmed before it's checked.
  const messageLength = (useWatch({ control, name: "message" }) ?? "").trim().length;
  const isOverLimit = messageLength > ANNOUNCEMENT_MESSAGE_MAX_LENGTH;

  const { execute, status } = useServerAction(serverClient.settings.updateAnnouncementBanner, {
    interceptors: [
      onSuccess(() => {
        router.refresh();
      }),
    ],
  });

  const handleFormSubmit = async (formValues: AnnouncementBannerFormValues) => {
    const [error] = await execute(formValues);

    if (error) {
      // The server rejects links that aren't http or https, which is a problem with the message.
      const isBadRequest = "code" in error && error.code === "BAD_REQUEST";
      setError(isBadRequest ? "message" : "root", { message: error.message });
      return;
    }

    reset(formValues);
    toast.success(formValues.enabled ? "announcement banner shown" : "announcement banner hidden");
  };

  const isSubmitting = status === "pending";

  return (
    <form aria-label="announcement banner" onSubmit={handleSubmit(handleFormSubmit)} noValidate>
      <Card size="default" className="w-full md:w-2/3 lg:w-1/2">
        <CardContent className="flex flex-col gap-5">
          <Field orientation="horizontal">
            <Controller
              control={control}
              name="enabled"
              render={({ field }) => (
                <Switch id="enabled" checked={field.value} onCheckedChange={field.onChange} />
              )}
            />
            <FieldLabel htmlFor="enabled">show banner</FieldLabel>
          </Field>
          <FieldGroup>
            <Field data-invalid={!!errors.message}>
              <FieldLabel htmlFor="message">message</FieldLabel>
              <Textarea
                id="message"
                rows={3}
                placeholder="scheduled maintenance on saturday from 18:00 utc. questions go to [#ops](https://example.slack.com/archives/C0123)."
                aria-invalid={!!errors.message}
                aria-describedby="message-description"
                {...register("message")}
              />
              <div className="flex items-start gap-2">
                <FieldError errors={[errors.message]} className="flex-1" />
                <FieldDescription id="message-description" className="ml-auto shrink-0">
                  <span
                    data-testid="message-count"
                    className={cn("tabular-nums", isOverLimit && "text-destructive")}
                  >
                    <span aria-hidden>
                      {messageLength}/{ANNOUNCEMENT_MESSAGE_MAX_LENGTH}
                    </span>
                    <span className="sr-only">
                      {messageLength} of {ANNOUNCEMENT_MESSAGE_MAX_LENGTH} characters
                    </span>
                  </span>
                </FieldDescription>
              </div>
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

/** Mirrors the form part for part (switch row, message field with its counter, save button). */
export const AnnouncementBannerFormSkeleton = () => (
  <Card size="default" aria-hidden className="w-full md:w-2/3 lg:w-1/2">
    <CardContent className="flex flex-col gap-5">
      <Field orientation="horizontal">
        <Skeleton className="h-4 w-7 rounded-lg" />
        <FieldLabel>show banner</FieldLabel>
      </Field>
      <FieldGroup>
        <Field>
          <FieldLabel>message</FieldLabel>
          <Skeleton className="h-16 w-full rounded-lg" />
          <div className="flex h-4.5 items-center justify-end">
            <Skeleton className="h-3 w-11" />
          </div>
        </Field>
      </FieldGroup>
    </CardContent>
    <CardFooter className="flex flex-row justify-end">
      <Skeleton className="h-8 w-32 rounded-lg" />
    </CardFooter>
  </Card>
);
