"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { onError, onSuccess } from "@orpc/client";
import { useServerAction } from "@orpc/react/hooks";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import type { ProjectDto } from "@ovr/api/contracts/projects";
import { Button } from "@ovr/ui/components/button";
import { Card, CardContent, CardFooter } from "@ovr/ui/components/card";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSkeleton,
} from "@ovr/ui/components/field";
import { CheckIcon, Icon } from "@ovr/ui/components/icon";
import { Input } from "@ovr/ui/components/input";
import { Skeleton } from "@ovr/ui/components/skeleton";
import { Switch } from "@ovr/ui/components/switch";
import { Textarea } from "@ovr/ui/components/textarea";
import { toast } from "@ovr/ui/components/toast";
import { Typography, TypographySkeleton } from "@ovr/ui/components/typography";

import { serverClient } from "@/lib/router";

const updateProjectSchema = z.object({
  name: z
    .string()
    .min(1, "you must enter a project name")
    .max(255, "the project name must be less than 255 characters"),
  description: z.string().max(511, "the project description must be less than 511 characters"),
  gitMainBranch: z
    .string()
    .min(1, "you must enter a baseline git branch")
    .max(255, "the baseline git branch must be less than 255 characters"),
  retentionDays: z
    .number()
    .int("retention days must be a whole number")
    .min(1, "retention days must be at least 1"),
  requiredReviewerCount: z
    .number()
    .int("required reviewer count must be a whole number")
    .min(1, "required reviewer count must be at least 1"),
  combinedStatusCheck: z.boolean(),
});

type UpdateProjectFormValues = z.infer<typeof updateProjectSchema>;

type UpdateProjectFormProps = {
  project: Pick<
    ProjectDto,
    | "id"
    | "name"
    | "description"
    | "gitMainBranch"
    | "retentionDays"
    | "requiredReviewerCount"
    | "combinedStatusCheck"
  >;
  statusCheckName: string;
};

export const UpdateProjectForm = ({ project, statusCheckName }: UpdateProjectFormProps) => {
  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors },
  } = useForm<UpdateProjectFormValues>({
    resolver: zodResolver(updateProjectSchema),
    defaultValues: {
      name: project.name,
      description: project.description ?? "",
      gitMainBranch: project.gitMainBranch,
      retentionDays: project.retentionDays,
      requiredReviewerCount: project.requiredReviewerCount,
      combinedStatusCheck: project.combinedStatusCheck,
    },
  });

  const { execute, status } = useServerAction(serverClient.projects.update, {
    interceptors: [
      onSuccess(() => {
        toast.success("settings saved");
      }),
      onError((err) => setError("root", { message: err.message })),
    ],
  });

  const handleFormSubmit = (values: UpdateProjectFormValues) => {
    execute({ id: project.id, patch: values });
  };

  const isSubmitting = status === "pending";

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} noValidate>
      <div className="flex flex-col gap-4">
        <Typography variant="h2">general</Typography>
        <Card size="default">
          <CardContent className="flex flex-col gap-5">
            <FieldGroup>
              <Field data-invalid={!!errors.name}>
                <FieldLabel htmlFor="name">name</FieldLabel>
                <Input
                  id="name"
                  placeholder="enter the project name"
                  aria-invalid={!!errors.name}
                  {...register("name")}
                />
                <FieldError errors={[errors.name]} />
              </Field>
            </FieldGroup>
            <FieldGroup>
              <Field data-invalid={!!errors.description}>
                <FieldLabel htmlFor="description">description</FieldLabel>
                <Textarea
                  id="description"
                  placeholder="enter the project description"
                  aria-invalid={!!errors.description}
                  {...register("description")}
                />
                <FieldError errors={[errors.description]} />
              </Field>
            </FieldGroup>
            <div className="flex flex-col gap-3 sm:flex-row">
              <FieldGroup>
                <Field data-invalid={!!errors.gitMainBranch}>
                  <FieldLabel htmlFor="gitMainBranch">git main branch</FieldLabel>
                  <Input
                    id="gitMainBranch"
                    placeholder="main"
                    aria-invalid={!!errors.gitMainBranch}
                    {...register("gitMainBranch")}
                  />
                  <FieldError errors={[errors.gitMainBranch]} />
                </Field>
              </FieldGroup>
              <FieldGroup>
                <Field data-invalid={!!errors.retentionDays}>
                  <FieldLabel htmlFor="retentionDays">retention days</FieldLabel>
                  <Input
                    id="retentionDays"
                    type="number"
                    step="1"
                    placeholder="90"
                    aria-invalid={!!errors.retentionDays}
                    {...register("retentionDays", { valueAsNumber: true })}
                  />
                  <FieldError errors={[errors.retentionDays]} />
                </Field>
              </FieldGroup>
              <FieldGroup>
                <Field data-invalid={!!errors.requiredReviewerCount}>
                  <FieldLabel htmlFor="requiredReviewerCount">required reviewers</FieldLabel>
                  <Input
                    id="requiredReviewerCount"
                    type="number"
                    step="1"
                    placeholder="1"
                    aria-invalid={!!errors.requiredReviewerCount}
                    {...register("requiredReviewerCount", {
                      valueAsNumber: true,
                    })}
                  />
                  <FieldError errors={[errors.requiredReviewerCount]} />
                </Field>
              </FieldGroup>
            </div>
            <Field orientation="horizontal">
              <Controller
                control={control}
                name="combinedStatusCheck"
                render={({ field }) => (
                  <Switch
                    id="combinedStatusCheck"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    aria-describedby="combinedStatusCheck-description"
                  />
                )}
              />
              <FieldContent>
                <FieldLabel htmlFor="combinedStatusCheck">
                  report to the combined status check
                </FieldLabel>
                <FieldDescription id="combinedStatusCheck-description">
                  post this project&apos;s results in the &ldquo;{statusCheckName}&rdquo; status
                  check, shared with every project that reports to it, instead of its own. it stays
                  pending until ci runs <code>ovr commits finalize --commit &lt;sha&gt;</code> after
                  its uploads, so add that step first.
                </FieldDescription>
              </FieldContent>
            </Field>
            <FieldError errors={[errors.root]} />
          </CardContent>
          <CardFooter className="flex flex-row justify-end">
            <Button type="submit" disabled={isSubmitting}>
              <Icon icon={CheckIcon} />
              {isSubmitting ? "saving..." : "save changes"}
            </Button>
          </CardFooter>
        </Card>
      </div>
    </form>
  );
};

export const UpdateProjectFormSkeleton = () => (
  <div aria-hidden className="flex flex-col gap-4">
    <TypographySkeleton variant="h2" className="w-24" />
    <Card size="default">
      <CardContent className="flex flex-col gap-5">
        <FieldGroup>
          <FieldSkeleton />
        </FieldGroup>
        <FieldGroup>
          <FieldSkeleton className="h-16" />
        </FieldGroup>
        <div className="flex flex-col gap-3 sm:flex-row">
          <FieldGroup>
            <FieldSkeleton />
          </FieldGroup>
          <FieldGroup>
            <FieldSkeleton />
          </FieldGroup>
          <FieldGroup>
            <FieldSkeleton />
          </FieldGroup>
        </div>
        <Field orientation="horizontal">
          <Skeleton className="h-4 w-7 rounded-lg" />
          <FieldContent>
            <FieldLabel>report to the combined status check</FieldLabel>
            <Skeleton className="h-12 w-full" />
          </FieldContent>
        </Field>
      </CardContent>
      <CardFooter className="flex flex-row justify-end">
        <Skeleton className="h-8 w-32 rounded-lg" />
      </CardFooter>
    </Card>
  </div>
);
