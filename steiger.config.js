import fsd from "@feature-sliced/steiger-plugin";
import { defineConfig } from "steiger";

export default defineConfig([
  ...fsd.configs.recommended,
  {
    rules: {
      "fsd/no-public-api-sidestep": "off",
      "fsd/no-wildcard-exports": "error",
    },
  },
]);
