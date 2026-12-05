import { FlatCompat } from "@eslint/eslintrc";

const compat = new FlatCompat({ baseDirectory: import.meta.dirname });

const config = [
  { ignores: [".next/**", "node_modules/**", "next-env.d.ts"] },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  // Photos are remote ImgBB URLs, so plain <img> is intentional.
  { rules: { "@next/next/no-img-element": "off" } },
];

export default config;
