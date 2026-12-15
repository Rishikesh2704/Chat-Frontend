import { useEffect, useRef } from "react";

export const useMobileBackButton = (isOpen: boolean, onClose: () => void) => {
  const isBackPressed = useRef<boolean>(false);
  useEffect(() => {
    if (!isOpen) return;

    window.history.pushState({ modal: true }, "");
    isBackPressed.current = false;
    const handlePopState = () => {
      isBackPressed.current = true;
      onClose();
    };

    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener("popstate", handlePopState);
      if (!isBackPressed.current) {
        window.history.back();
      }
    };
  }, [isOpen, onClose]);
};
