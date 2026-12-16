import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";

import { User } from "./lib/context.tsx";
import { store } from "./redux/store.ts";
import { Provider } from "react-redux";
import ToastWrapper from "./lib/ToastWrapper.tsx";
import BoundaryWrapper from "./utils/Boundary/BoundaryWrapper.tsx";

window.addEventListener("error", (e) => {
  console.error("Uncaught global error: ", e.error || e.message);
});
window.addEventListener("unhandledrejection", (e) => {
  console.error("Unhandled rejection error: ", e.reason);
});

createRoot(document.getElementById("root")!, {
  onUncaughtError: (error, erroInfo) => {
    console.error("Uncaught error: ", error, "Erro info: ", erroInfo);
  },
  onCaughtError: (error, errorInfo) => {
    console.error("Caught error: ", error, "Erro info: ", errorInfo);
  },
}).render(
  <StrictMode>
    <Provider store={store}>
      <BoundaryWrapper>
        <User>
          <App />
        </User>
      </BoundaryWrapper>
      <ToastWrapper />
    </Provider>
  </StrictMode>,
);
