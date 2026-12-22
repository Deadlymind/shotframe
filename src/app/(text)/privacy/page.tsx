import type { Metadata } from "next";
import { HungLetter } from "@/components/site/hung";
import { SavedWork } from "@/components/site/saved-work";
import { DesignNote } from "@/design/DesignSwitch";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "ShotFrame styles, annotates and exports your screenshots entirely in your browser. No uploads, no accounts, no database and no tracking.",
  alternates: { canonical: "/privacy/" },
};

const sections: { title: string; body: string[] }[] = [
  {
    title: "What happens to your screenshots",
    body: [
      "When you paste, drop or choose an image, your browser reads it from your device. ShotFrame then draws, marks and exports it inside your own browser tab. No server receives it, and there are no accounts.",
      "An exported image is saved like any download, or written to your clipboard when you choose Copy image. Your original files are never changed.",
    ],
  },
  {
    title: "What stays in this browser",
    body: [
      "So that closing the tab loses nothing, your browser keeps the current work on this device: the screenshots you added, the look, the marks and the captions. It also keeps the looks you save, your language and your theme.",
      "Only this browser on this device can read it. It stays until you replace it, clear it here, or delete the site data in your browser settings.",
      "If you work in two tabs, the version of the other tab is kept as well. The editor offers it when you open it, up to three times, and deletes it after that or after 14 days.",
    ],
  },
  {
    title: "Hidden areas",
    body: [
      "When you blur, pixelate or cover a part of a screenshot, the exported image has new pixels there. The original ones are not in the file. The saved work and project files do contain the original screenshot, so that you can still move the area: share the exported image, not the project.",
      "The project menu can also save a file without them. What was hidden or cropped away is then missing from that file for good.",
    ],
  },
  {
    title: "Clipboard",
    body: ["Pasting with Ctrl+V or ⌘V only hands over what you paste. Paste from clipboard and Copy image ask your browser for access when you press them. Nothing is read or written in the background."],
  },
  {
    title: "Other Loadout apps",
    body: ["Send to… opens another Loadout app in a new tab and passes the file directly between the two tabs, on your device. It happens only when you choose it."],
  },
  {
    title: "What the web server sees",
    body: [
      "The site is a set of ordinary files. Like any website, the hosting provider may keep standard access logs, such as IP address, browser type and time of request, for security and reliability. They never contain your images, file names or texts.",
      "There are no analytics, no advertising and no tracking scripts, and no cookies are set for them. Fonts come from this site.",
    ],
  },
  {
    title: "Checking it yourself",
    body: ["Load the editor, disconnect from the internet and keep working. Everything goes on, because nothing is sent anywhere."],
  },
];

export default function PrivacyPage() {
  return (
    <>
      <div className="notice-head">
        <h1>Privacy policy</h1>
        <HungLetter />
      </div>
      <div className="notice-body policy">
        <div className="policy-lead">
          <p>Your screenshots stay on your device. ShotFrame has no server that could see, store or share them.</p>
          <SavedWork />
        </div>
        <div className="policy-list">
          {sections.map((section) => (
            <section key={section.title}>
              <h2>{section.title}</h2>
              {section.body.map((text) => (
                <p key={text}>{text}</p>
              ))}
              {section.title === "What the web server sees" ? <DesignNote /> : null}
            </section>
          ))}
          <p className="quiet">Last updated on 22 December 2026. If this policy changes, the new version appears on this page with a new date.</p>
        </div>
      </div>
    </>
  );
}
