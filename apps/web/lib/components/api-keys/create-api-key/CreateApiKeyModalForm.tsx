"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { onError, onSuccess } from "@orpc/client";
import { useServerAction } from "@orpc/react/hooks";
import { useId, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { API_KEY_NAME_MAX_LENGTH } from "@ovr/api/contracts/apiKeys";
import { Button } from "@ovr/ui/components/button";
import {
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@ovr/ui/components/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@ovr/ui/components/field";
import { Input } from "@ovr/ui/components/input";

import { serverClient } from "@/lib/router";

import type { ApiKeyScope } from "../scope";
import { CreateApiKeyModalReveal } from "./CreateApiKeyModalReveal";

const createApiKeyFormSchema = z.object({
  name: z
    .string()
    .min(1, "you must enter a name")
    .max(
      API_KEY_NAME_MAX_LENGTH,
      `the name must be less than ${API_KEY_NAME_MAX_LENGTH} characters`,
    ),
});

type CreateApiKeyFormValues = z.infer<typeof createApiKeyFormSchema>;

type CreateApiKeyModalFormProps = {
  scope: ApiKeyScope;
};

const DESCRIPTIONS = {
  project: "used to authenticate uploads for this project",
  organization: "used to authenticate uploads to any project in the organization",
} satisfies Record<ApiKeyScope["kind"], string>;

type CreatedKey = { key: string };

type CreateKeyError = { message: string };

export const CreateApiKeyModalForm = ({ scope }: CreateApiKeyModalFormProps) => {
  const [apiKey, setApiKey] = useState<string | null>(null);
  const nameId = useId();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CreateApiKeyFormValues>({
    resolver: zodResolver(createApiKeyFormSchema),
    defaultValues: { name: "" },
  });

  const onCreated = ({ key }: CreatedKey) => setApiKey(key);
  const onFailed = (err: CreateKeyError) => setError("root", { message: err.message });
  const createProjectKey = useServerAction(serverClient.apiKeys.create, {
    interceptors: [onSuccess(onCreated), onError(onFailed)],
  });
  const createOrganizationKey = useServerAction(serverClient.apiKeys.createOrganizationKey, {
    interceptors: [onSuccess(onCreated), onError(onFailed)],
  });

  if (apiKey) {
    return (
      <>
        <DialogHeader>
          <DialogTitle>api key created</DialogTitle>
        </DialogHeader>
        <CreateApiKeyModalReveal apiKey={apiKey} />
      </>
    );
  }

  const handleFormSubmit = (values: CreateApiKeyFormValues) => {
    if (scope.kind === "project") {
      void createProjectKey.execute({ projectId: scope.projectId, ...values });
    } else {
      void createOrganizationKey.execute(values);
    }
  };

  const isSubmitting =
    (scope.kind === "project" ? createProjectKey : createOrganizationKey).status === "pending";

  return (
    <>
      <DialogHeader>
        <DialogTitle>new api key</DialogTitle>
        <DialogDescription>{DESCRIPTIONS[scope.kind]}</DialogDescription>
      </DialogHeader>
      <form onSubmit={handleSubmit(handleFormSubmit)}>
        <FieldGroup className="pb-6">
          <Field data-invalid={!!errors.name}>
            <FieldLabel htmlFor={nameId}>name</FieldLabel>
            <Input
              id={nameId}
              placeholder="enter a name for the api key"
              aria-invalid={!!errors.name}
              {...register("name")}
            />
            <FieldDescription>a label to help identify this api key later</FieldDescription>
            <FieldError errors={[errors.name]} />
          </Field>
          <FieldError errors={[errors.root]} />
        </FieldGroup>
        <DialogFooter showCloseButton>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "creating..." : "create"}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
};
