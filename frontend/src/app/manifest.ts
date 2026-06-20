import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "kscribe",
    short_name: "kscribe",
    description: "Local real-time transcription & summarization",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#00c2ff",
  };
}
