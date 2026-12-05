"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { onError, onSuccess } from "@orpc/client";
import { useServerAction } from "@orpc/react/hooks";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import type {
  GitAuthTypeSchema,
  GitIntegrationSchema,
  GitProviderSchema,
} from "@ovr/api/contracts/gitIntegrations";
import { Button } from "@ovr/ui/components/button";
import { Card, CardContent, CardFooter } from "@ovr/ui/components/card";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSkeleton,
} from "@ovr/ui/components/field";
import { CheckIcon, Icon } from "@ovr/ui/components/icon";
import { Input } from "@ovr/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ovr/ui/components/select";
import { Skeleton } from "@ovr/ui/components/skeleton";
import { toast } from "@ovr/ui/components/toast";

import { serverClient } from "@/lib/router";

import { StatusChecksToggleButton } from "./StatusChecksToggleButton";

const PROVIDERS: { value: GitProviderSchema; label: string }[] = [
  { value: "github", label: "github" },
];

const AUTH_TYPE_LABELS: Record<GitAuthTypeSchema, string> = {
  token: "access token",
  github_app: "github app",
};

// A token is only required when there's no stored one to keep.
const makeGitIntegrationSchema = (hasStoredToken: boolean) =>
  z
    .object({
      provider: z.enum(["github"]),
      authType: z.enum(["token", "github_app"]),
      repoIdentifier: z.string().min(1, "you must enter a repository").max(512),
      token: z.string().max(512),
    })
    .refine(
      (values) => values.authType !== "token" || hasStoredToken || values.token.trim() !== "",
      { path: ["token"], message: "you must enter an access token" },
    );

type GitIntegrationFormValues = z.infer<ReturnType<typeof makeGitIntegrationSchema>>;

export type GitIntegrationFormProps = {
  projectId: string;
  integration: GitIntegrationSchema | null;
  availableAuthTypes: Record<GitProviderSchema, GitAuthTypeSchema[]>;
  // The name of the organization's combined status check, when builds report to it instead of
  // posting their own.
  combinedStatusCheck?: string | null;
};

export const GitIntegrationForm = ({
  projectId,
  integration,
  availableAuthTypes,
  combinedStatusCheck = null,
}: GitIntegrationFormProps) => {
  const router = useRouter();

  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors },
  } = useForm<GitIntegrationFormValues>({
    resolver: zodResolver(
      makeGitIntegrationSchema(integration?.authType === "token" && integration.hasToken),
    ),
    defaultValues: {
      provider: integration?.provider ?? "github",
      authType: integration?.authType ?? "token",
      repoIdentifier: integration?.repoIdentifier ?? "",
      token: "",
    },
  });

  const provider = useWatch({ control, name: "provider" });
  const authType = useWatch({ control, name: "authType" });
  // Kept even if no longer offered, so the integration can be switched off it.
  const authTypeOptions = [
    ...new Set([
      ...availableAuthTypes[provider],
      ...(integration?.provider === provider ? [integration.authType] : []),
    ]),
  ].map((value) => ({ value, label: AUTH_TYPE_LABELS[value] }));
  const showAuthType = authTypeOptions.length > 1;

  const save = useServerAction(serverClient.gitIntegrations.upsert, {
    interceptors: [
      onSuccess(() => {
        toast.success("git integration saved");
        router.refresh();
      }),
      onError((err) => setError("root", { message: err.message })),
    ],
  });

  const test = useServerAction(serverClient.gitIntegrations.testConnection, {
    interceptors: [
      onSuccess((result) => {
        if (result.ok) {
          toast.success("connection ok");
        } else {
          toast.error(result.error ?? "connection failed");
        }
      }),
      onError((err) => {
        toast.error(err.message);
      }),
    ],
  });

  const disconnect = useServerAction(serverClient.gitIntegrations.remove, {
    interceptors: [
      onSuccess(() => {
        toast.success("git integration removed");
        router.refresh();
      }),
    ],
  });

  const handleFormSubmit = (values: GitIntegrationFormValues) => {
    save.execute({
      projectId,
      provider: values.provider,
      repoIdentifier: values.repoIdentifier,
      authType: values.authType,
      token:
        values.authType === "github_app" || values.token.trim() === "" ? undefined : values.token,
    });
  };

  const isSaving = save.status === "pending";

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} noValidate>
      <Card size="default" className="@container">
        <CardContent className="flex flex-col gap-5">
          <FieldGroup>
            <Field data-invalid={!!errors.provider}>
              <FieldLabel htmlFor="provider">provider</FieldLabel>
              <Controller
                control={control}
                name="provider"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="provider" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PROVIDERS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <FieldError errors={[errors.provider]} />
            </Field>
          </FieldGroup>
          <FieldGroup>
            <Field data-invalid={!!errors.repoIdentifier}>
              <FieldLabel htmlFor="repoIdentifier">repository</FieldLabel>
              <Input
                id="repoIdentifier"
                placeholder="owner/repo"
                aria-invalid={!!errors.repoIdentifier}
                {...register("repoIdentifier")}
              />
              <FieldError errors={[errors.repoIdentifier]} />
            </Field>
          </FieldGroup>
          {showAuthType ? (
            <FieldGroup>
              <Field data-invalid={!!errors.authType}>
                <FieldLabel htmlFor="authType">authentication</FieldLabel>
                <Controller
                  control={control}
                  name="authType"
                  render={({ field }) => (
                    <Select
                      items={authTypeOptions}
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      <SelectTrigger id="authType" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {authTypeOptions.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <FieldError errors={[errors.authType]} />
              </Field>
            </FieldGroup>
          ) : null}
          {authType === "token" ? (
            <FieldGroup>
              <Field data-invalid={!!errors.token}>
                <FieldLabel htmlFor="token">access token</FieldLabel>
                <Input
                  id="token"
                  type="password"
                  autoComplete="off"
                  placeholder={
                    integration?.hasToken ? "re-enter to update the stored token" : "paste a token"
                  }
                  aria-invalid={!!errors.token}
                  {...register("token")}
                />
                <FieldError errors={[errors.token]} />
              </Field>
            </FieldGroup>
          ) : null}
          {combinedStatusCheck !== null ? (
            <FieldDescription>
              this project&apos;s builds report to the combined &ldquo;{combinedStatusCheck}&rdquo;
              status check instead of posting their own. change it in{" "}
              <Link href="/settings/builds">build settings</Link>.
            </FieldDescription>
          ) : null}
          <FieldError errors={[errors.root]} />
        </CardContent>
        <CardFooter className="flex flex-col items-stretch gap-2 @md:flex-row @md:items-center @md:justify-between">
          {integration ? (
            <div className="flex flex-col gap-2 @md:flex-row">
              <Button
                type="button"
                variant="outline"
                color="red"
                disabled={disconnect.status === "pending"}
                onClick={() => disconnect.execute({ projectId })}
                className="w-full @md:w-auto"
              >
                disconnect
              </Button>
              {combinedStatusCheck === null ? (
                <StatusChecksToggleButton
                  projectId={projectId}
                  enabled={integration.statusChecksEnabled}
                  className="w-full @md:w-auto"
                />
              ) : null}
            </div>
          ) : null}
          <div className="flex flex-col gap-2 @md:ml-auto @md:flex-row">
            {integration ? (
              <Button
                type="button"
                variant="outline"
                disabled={test.status === "pending"}
                onClick={() => test.execute({ projectId })}
                className="w-full @md:w-auto"
              >
                {test.status === "pending" ? "testing..." : "test connection"}
              </Button>
            ) : null}
            <Button type="submit" disabled={isSaving} className="w-full @md:w-auto">
              <Icon icon={CheckIcon} />
              {isSaving ? "saving..." : "save"}
            </Button>
          </div>
        </CardFooter>
      </Card>
    </form>
  );
};

export const GitIntegrationFormSkeleton = () => (
  <Card size="default" aria-hidden>
    <CardContent className="flex flex-col gap-5">
      <FieldGroup>
        <FieldSkeleton />
      </FieldGroup>
      <FieldGroup>
        <FieldSkeleton />
      </FieldGroup>
      <FieldGroup>
        <FieldSkeleton />
      </FieldGroup>
    </CardContent>
    <CardFooter className="flex flex-row justify-end">
      <Skeleton className="h-8 w-16 rounded-lg" />
    </CardFooter>
  </Card>
);
