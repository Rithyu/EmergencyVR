import { create } from "zustand";
import { persist } from "zustand/middleware";

export type GraphicsQuality = "low" | "medium" | "high";

export const QUALITY_PRESETS: Record<GraphicsQuality, { particleLimit: number; shadows: boolean; shadowMapSize: number; drawDistance: number }> = {
  low: { particleLimit: 60, shadows: false, shadowMapSize: 512, drawDistance: 40 },
  medium: { particleLimit: 160, shadows: true, shadowMapSize: 1024, drawDistance: 70 },
  high: { particleLimit: 320, shadows: true, shadowMapSize: 2048, drawDistance: 120 },
};

interface SettingsState {
  graphicsQuality: GraphicsQuality;
  audioVolume: number;
  mouseSensitivity: number;
  guidanceEnabled: boolean;
  vrComfortMode: boolean;
  highContrast: boolean;
  setGraphicsQuality: (q: GraphicsQuality) => void;
  setAudioVolume: (v: number) => void;
  setMouseSensitivity: (v: number) => void;
  setGuidanceEnabled: (v: boolean) => void;
  setVrComfortMode: (v: boolean) => void;
  setHighContrast: (v: boolean) => void;
  hydrateFromServer: (p: { graphics_quality: GraphicsQuality; audio_volume: number; mouse_sensitivity: number; guidance_enabled: boolean; vr_comfort_mode: boolean; accessibility: Record<string, any> }) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      graphicsQuality: "medium",
      audioVolume: 0.8,
      mouseSensitivity: 1.0,
      guidanceEnabled: true,
      vrComfortMode: true,
      highContrast: false,
      setGraphicsQuality: (graphicsQuality) => set({ graphicsQuality }),
      setAudioVolume: (audioVolume) => set({ audioVolume }),
      setMouseSensitivity: (mouseSensitivity) => set({ mouseSensitivity }),
      setGuidanceEnabled: (guidanceEnabled) => set({ guidanceEnabled }),
      setVrComfortMode: (vrComfortMode) => set({ vrComfortMode }),
      setHighContrast: (highContrast) => set({ highContrast }),
      hydrateFromServer: (p) =>
        set({
          graphicsQuality: p.graphics_quality,
          audioVolume: p.audio_volume,
          mouseSensitivity: p.mouse_sensitivity,
          guidanceEnabled: p.guidance_enabled,
          vrComfortMode: p.vr_comfort_mode,
          highContrast: !!p.accessibility?.high_contrast,
        }),
    }),
    { name: "emergencyvr-settings" },
  ),
);
