import { defineConfig } from "vite";
import { fresh } from "@fresh/plugin-vite";

const mongoExternals = [
  "mongodb",
  "bson",
  "sparse-bitfield",
  "@mongodb-js/saslprep",
  "memory-pager",
];

export default defineConfig({
  plugins: [fresh() as unknown as import("vite").PluginOption],
  resolve: {
    dedupe: ["preact"],
  },
  ssr: {
    external: mongoExternals,
  },
  build: {
    rollupOptions: {
      external: mongoExternals,
    },
  },
});
