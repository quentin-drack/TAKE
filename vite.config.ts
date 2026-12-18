import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import fs from "node:fs";
export default defineConfig({
  plugins: [
    viteSingleFile(),
    {
      name: "notices",
      enforce: "post",
      transformIndexHtml(html) {
        return html.replace(
          "</body>",
          "<!-- " +
            fs.readFileSync("NOTICES.txt", "utf8").replaceAll("--", "- -") +
            " --></body>",
        );
      },
    },
  ],
  build: { target: "es2022", chunkSizeWarningLimit: 2000 },
});
