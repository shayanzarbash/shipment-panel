import type { MetadataRoute } from "next";
import { defaultLocale, messages } from "@/src/i18n";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: messages[defaultLocale]["app.title"],
    short_name: "Shipment Ops",
    description: messages[defaultLocale]["app.description"],
    start_url: "/en/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#f6f7f9",
    theme_color: "#476887",
    icons: [
      {
        src: "/icon",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
