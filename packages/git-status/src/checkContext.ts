const PRODUCT_NAME = "Open Visual Regression";

export const COMBINED_CHECK_CONTEXT = PRODUCT_NAME;

export const formatCheckContext = (projectName: string): string =>
  `${PRODUCT_NAME} / ${projectName}`;
