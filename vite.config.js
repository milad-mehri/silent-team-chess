import { defineConfig } from "vite";
import { copyFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

// Keep previously shared media links working without publishing local editing drafts.
const publishedMedia = [
  "broadcast-review.mp4",
  "broadcast-review.vtt",
  "demo1.mp4",
  "demo1.vtt",
  "narration.vtt",
  "poster.jpg",
  "silent-team-chess-horizontal.mp4",
  "silent-team-chess-vertical.mp4",
];

export default defineConfig({
  build: { copyPublicDir: false },
  plugins: [
    {
      name: "published-media",
      apply: "build",
      writeBundle({ dir }) {
        const target = join(dir, "media");
        mkdirSync(target, { recursive: true });
        for (const file of publishedMedia) {
          copyFileSync(join("public", "media", file), join(target, file));
        }
      },
    },
  ],
});
