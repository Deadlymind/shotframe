import { appManifest } from "@/kit/manifest";
import { siteConfig } from "@/lib/site";

export const dynamic = "force-static";

export default function manifest() {
  return appManifest("shotframe", { description: siteConfig.description, themeColor: "#8e9bff", backgroundColor: "#8e9bff" });
}
