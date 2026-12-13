import { type OvrConfig } from "@open-visual-regression/cli/config";

export default {
  viewports: [
    { name: "desktop", width: 1280 },
    { name: "tablet", width: 768 },
    { name: "mobile", width: 375 },
  ],
  defaultViewports: ["desktop"],
  deviceScaleFactor: 2,
} as const satisfies OvrConfig;
