import { createRoot } from "react-dom/client";
import { Core } from "@clepse/core";
import { browserStorage } from "@clepse/storage";
import "@fontsource-variable/inter/index.css";
import "./style.css";
import { initialLanguage, messages, preference } from "./i18n";
import { App } from "./App";

const root = createRoot(document.getElementById("root")!);
const t = messages[initialLanguage];
document.documentElement.lang = initialLanguage;
document.documentElement.dataset.theme = preference("theme") ?? "light";
root.render(<div className="splash">{t.loading}</div>);

async function start() {
  try {
    const core = await Core.open(browserStorage());
    root.render(<App core={core} />);
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    root.render(
      <div className="splash" role="alert">
        <img width="40" src="/clepse.svg" alt="Clepse" />
        <p>{code === "busy" || code === "newer" ? t[code] : t.storage}</p>
        <button className="primary" onClick={() => location.reload()}>
          {t.retry}
        </button>
      </div>,
    );
  }
}
void start();
