// Every story is excluded, so the index leaves this file out. Webpack and Rspack still bundle it.
import { Hidden } from "./Hidden";

export default {
  title: "Components/Hidden",
  component: Hidden,
  excludeStories: /.*/,
};

export const Default = {};
