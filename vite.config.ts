import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { hanumanPreviewJpgBase64 } from "./build/hanuman-preview";

// The social-share preview image is stored base64-encoded as text
// (build/hanuman-preview.ts) because only UTF-8 files can be pushed to
// GitHub from here. Emit it as a real /hanuman-preview.jpg in dist so
// WhatsApp/social link previews (og:image) can fetch it.
function hanumanPreviewImage(): Plugin {
  return {
    name: "hanuman-preview-image",
    generateBundle() {
      const bytes = Uint8Array.from(atob(hanumanPreviewJpgBase64), (c) =>
        c.charCodeAt(0),
      );
      this.emitFile({
        type: "asset",
        fileName: "hanuman-preview.jpg",
        source: bytes,
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), hanumanPreviewImage()],
});
