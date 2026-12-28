import { Card, CardContent, CardHeader } from "@ovr/ui/components/card";
import { Typography } from "@ovr/ui/components/typography";

import { CodeBlock } from "@/lib/components/code-block/CodeBlock";

const getSampleCommand = (projectId: string) => `OVR_API_KEY=<your-api-key> ovr upload storybook \\
  --dir ./storybook-static \\
  --project ${projectId} \\
  --server-url <your-ovr-server-url> \\
  --branch $(git branch --show-current) \\
  --commit $(git rev-parse HEAD) \\
  --name "$(git log -1 --pretty=%s)" \\
  --author "$(git log -1 --pretty=%an)"`;

type NoBuildsSectionProps = {
  projectId: string;
};

export const NoBuildsSection = ({ projectId }: NoBuildsSectionProps) => (
  <Card className="bg-pixel-grid py-20">
    <CardHeader className="flex justify-center">
      <Typography variant="h2" as="h2">
        no builds yet
      </Typography>
    </CardHeader>
    <CardContent className="flex flex-col items-center justify-center gap-6">
      <Typography variant="caption" className="text-sm">
        builds appear here once you run the ovr cli to upload snapshots for this project.
      </Typography>
      <CodeBlock code={getSampleCommand(projectId)} className="w-full max-w-lg" />
    </CardContent>
  </Card>
);
