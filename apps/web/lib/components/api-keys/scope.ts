// Which keys an API keys section manages: one project's, or the organization's, which can
// upload to any project.
export type ApiKeyScope = { kind: "project"; projectId: string } | { kind: "organization" };
