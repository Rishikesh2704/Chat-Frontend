import { useEffect, useRef } from "react";

export const useMobileBackButton = (isOpen: boolean, onClose: () => void) => {
  const isBackPressed = useRef<boolean>(false);
  useEffect(() => {
    if (!isOpen) return;
    let isMobile = false;
    const mediaMatch = window.matchMedia("(max-width: 500px)");

    const handleOnScreenChange = (e: MediaQueryListEvent) => {
      isMobile = e.matches;
    };

    const handlePopState = () => {
      isBackPressed.current = true;
      onClose();
    };

    if (isMobile) {
      window.history.pushState({ modal: true }, "");
      isBackPressed.current = false;

      window.addEventListener("popstate", handlePopState);
    }

    mediaMatch.addEventListener("change", handleOnScreenChange);

    return () => {
      window.removeEventListener("popstate", handlePopState);
      mediaMatch.removeEventListener("change", handleOnScreenChange);

      if (!isBackPressed.current && isMobile) {
        console.log("Fahhh");
        window.history.back();
      }
    };
  }, [isOpen, onClose]);
};
