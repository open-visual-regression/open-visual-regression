"use client";

import { useParams } from "next/navigation";

import { Card, CardContent, CardHeader } from "@ovr/ui/components/card";
import { Typography } from "@ovr/ui/components/typography";

import { ButtonLink } from "@/lib/components/button-link/ButtonLink";

type BuildNotFoundProps = {
  resource: "build" | "snapshot";
};

const DESCRIPTIONS: Record<BuildNotFoundProps["resource"], string> = {
  build: "it may have been deleted after the project's retention period.",
  snapshot: "its build may have been deleted after the project's retention period.",
};

// We don't keep a record of purged builds, so a deleted build can't be told apart from an
// id that never existed. The copy covers both and points at the only way to get a new one.
export const BuildNotFound = ({ resource }: BuildNotFoundProps) => {
  const { projectId } = useParams<{ projectId: string }>();

  return (
    <Card className="bg-pixel-grid py-20">
      <CardHeader className="flex justify-center">
        <Typography variant="h2" as="h1">
          {resource} not found
        </Typography>
      </CardHeader>
      <CardContent className="flex flex-col items-center justify-center gap-6 text-center">
        <Typography variant="caption" as="p" className="max-w-md text-sm">
          {DESCRIPTIONS[resource]} upload a new build to replace it.
        </Typography>
        <ButtonLink href={`/projects/${projectId}`} variant="outline" color="neutral">
          view project builds
        </ButtonLink>
      </CardContent>
    </Card>
  );
};
