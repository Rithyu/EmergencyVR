import { useEffect, useState } from "react";

export type XRSupportState = "checking" | "supported" | "unsupported";

/** Real runtime WebXR capability detection - never assumes support. */
export function useXRSupport(): XRSupportState {
  const [state, setState] = useState<XRSupportState>("checking");

  useEffect(() => {
    const nav = navigator as Navigator & { xr?: { isSessionSupported: (mode: string) => Promise<boolean> } };
    if (!nav.xr) {
      setState("unsupported");
      return;
    }
    nav.xr
      .isSessionSupported("immersive-vr")
      .then((ok) => setState(ok ? "supported" : "unsupported"))
      .catch(() => setState("unsupported"));
  }, []);

  return state;
}
