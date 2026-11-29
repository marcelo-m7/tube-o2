import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { AppProviders } from '@/app/providers/AppProviders';
import { i18nReady } from '@/i18n/config';

// Resolve the selected language before the first React render.
void i18nReady.then(() => {
  createRoot(document.getElementById("root")!).render(
    <AppProviders>
      <App />
    </AppProviders>
  );
});