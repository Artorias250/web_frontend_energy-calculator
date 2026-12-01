import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, HashRouter } from "react-router";
import "bootstrap/dist/css/bootstrap.min.css";
import "./styles.css";
import App from "./App";
import { Provider } from "react-redux";
import { store } from "./store";
import { PAGES_MODE } from "./config";
const Router = PAGES_MODE ? HashRouter : BrowserRouter;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Provider store={store}>
    <Router>
      <App />
    </Router>
    </Provider>
  </StrictMode>,
);

// В режиме dev service worker не включён: он не мешает запросам и отладке ЛР6.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  import('virtual:pwa-register').then(({ registerSW }) => registerSW({
    immediate: true,
    onOfflineReady() { window.dispatchEvent(new Event('pwa-offline-ready')); },
    onRegisterError(error) { console.error('Не удалось зарегистрировать PWA:', error); },
  }));
}
