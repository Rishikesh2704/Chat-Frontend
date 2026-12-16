import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import "./BoundaryWrapper.css";
import type React from "react";
import { ErrorBoundary } from "react-error-boundary";
import { faFaceSadCry, faRotateRight } from "@fortawesome/free-solid-svg-icons";

function fallbackComponent({
  error,
  resetErrorBoundary,
}: {
  error: any;
  resetErrorBoundary: any;
}) {
  return (
    <div className="FallBack">
      <FontAwesomeIcon id="FallBack_icon" icon={faFaceSadCry} />
      <pre className="FallBack_message">
        {error.message ? error.message : "Internal Server Error"}
      </pre>
      <button className="FallBack_btn" onClick={() => {resetErrorBoundary(); window.location.reload()}}>
        <FontAwesomeIcon icon={faRotateRight} />
        Try Again
      </button>
    </div>
  );
}

export default function BoundaryWrapper({
  children,
  resetFunction,
}: {
  children: React.ReactNode;
  resetFunction?: () => any;
}) {
  return (
    <ErrorBoundary
      FallbackComponent={fallbackComponent}
      onReset={() => (resetFunction ? resetFunction() : null)}
    >
      {children}
    </ErrorBoundary>
  );
}
