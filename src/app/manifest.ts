import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
  return {
    name: "Crack 5 - Armá tu equipo de fútbol",
    short_name: "Crack 5",
    description: "Organizá tu partido de fútbol 5, equilibrá equipos y armá tu alineación en la cancha.",
    start_url: `${basePath}/`,
    display: "standalone",
    background_color: "#090310",
    theme_color: "#090310",
    orientation: "portrait",
    icons: [
      {
        src: `${basePath}/logo.png`,
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
