import { defineConfig, type PluginOption } from "vite";
import { fresh } from "@fresh/plugin-vite";

export default defineConfig({
  plugins: [fresh() as unknown as PluginOption],
  resolve: {
    dedupe: ["preact"],
  },
  ssr: {
    external: ["mongodb", "bson", "sparse-bitfield", "@mongodb-js/saslprep"],
  },
});
