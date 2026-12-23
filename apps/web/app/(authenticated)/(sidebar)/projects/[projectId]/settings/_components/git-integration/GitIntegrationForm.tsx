"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { onError, onSuccess } from "@orpc/client";
import { useServerAction } from "@orpc/react/hooks";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import {
  gitAuthTypeSchema,
  type GitAuthTypeSchema,
  type GitIntegrationSchema,
  type GitProviderSchema,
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
  github_app: "github app",
};

const gitIntegrationFormSchema = z.object({
  provider: z.enum(["github"]),
  authType: gitAuthTypeSchema.optional(),
  repoIdentifier: z.string().min(1, "you must enter a repository").max(512),
});

type GitIntegrationFormValues = z.infer<typeof gitIntegrationFormSchema>;

export type GitIntegrationFormProps = {
  projectId: string;
  integration: GitIntegrationSchema | null;
  availableAuthTypes: Record<GitProviderSchema, GitAuthTypeSchema[]>;
};

export const GitIntegrationForm = ({
  projectId,
  integration,
  availableAuthTypes,
}: GitIntegrationFormProps) => {
  const router = useRouter();

  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors },
  } = useForm<GitIntegrationFormValues>({
    resolver: zodResolver(gitIntegrationFormSchema),
    defaultValues: {
      provider: integration?.provider ?? "github",
      authType: integration?.authType ?? availableAuthTypes[integration?.provider ?? "github"][0],
      repoIdentifier: integration?.repoIdentifier ?? "",
    },
  });

  const provider = useWatch({ control, name: "provider" });
  // Kept even if no longer offered, so the integration can be switched off it.
  const authTypeOptions = [
    ...new Set([
      ...availableAuthTypes[provider],
      ...(integration?.provider === provider ? [integration.authType] : []),
    ]),
  ].map((value) => ({ value, label: AUTH_TYPE_LABELS[value] }));
  const showAuthType = authTypeOptions.length > 1;
  const canAuthenticate = availableAuthTypes[provider].length > 0;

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
    const authType = values.authType ?? authTypeOptions[0]?.value;
    if (!authType) {
      return;
    }

    void save.execute({
      projectId,
      provider: values.provider,
      repoIdentifier: values.repoIdentifier,
      authType,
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
          {canAuthenticate ? null : (
            <FieldDescription>
              this deployment has no way to authenticate with {provider} yet. ask whoever runs OVR
              to set it up.
            </FieldDescription>
          )}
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
              <StatusChecksToggleButton
                projectId={projectId}
                enabled={integration.statusChecksEnabled}
                className="w-full @md:w-auto"
              />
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
            <Button
              type="submit"
              disabled={isSaving || !canAuthenticate}
              className="w-full @md:w-auto"
            >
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
