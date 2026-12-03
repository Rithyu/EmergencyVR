import { useEffect, useState } from "react";

import { api } from "@/services/api";
import { GraphicsQuality, useSettingsStore } from "@/stores/settingsStore";
import { useTraineeStore } from "@/stores/traineeStore";

export default function Settings() {
  const traineeId = useTraineeStore((s) => s.traineeId);
  const settings = useSettingsStore();
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!traineeId) return;
    api.getPreferences(traineeId).then((p) => settings.hydrateFromServer(p));
  }, [traineeId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function save() {
    if (!traineeId) return;
    await api.putPreferences(traineeId, {
      graphics_quality: settings.graphicsQuality,
      audio_volume: settings.audioVolume,
      mouse_sensitivity: settings.mouseSensitivity,
      guidance_enabled: settings.guidanceEnabled,
      vr_comfort_mode: settings.vrComfortMode,
      accessibility: { high_contrast: settings.highContrast },
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  }

  return (
    <div className="mx-auto max-w-2xl p-8">
      <h1 className="mb-6 text-2xl font-semibold">Settings</h1>

      <Section title="Graphics">
        <div className="flex gap-2">
          {(["low", "medium", "high"] as GraphicsQuality[]).map((q) => (
            <button
              key={q}
              onClick={() => settings.setGraphicsQuality(q)}
              className={`rounded-md px-4 py-2 text-sm capitalize ${
                settings.graphicsQuality === q ? "bg-accent" : "bg-panel2 hover:bg-border"
              }`}
            >
              {q}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-gray-500">
          Lower presets reduce particle counts and shadow resolution for smoother performance on modest hardware.
          Simulation correctness (fire/smoke/pathfinding) is unaffected by this setting.
        </p>
      </Section>

      <Section title="Audio">
        <Slider label="Volume" value={settings.audioVolume} onChange={settings.setAudioVolume} />
      </Section>

      <Section title="Controls">
        <Slider label="Mouse sensitivity" value={settings.mouseSensitivity} min={0.2} max={2.5} onChange={settings.setMouseSensitivity} />
      </Section>

      <Section title="Training Guidance">
        <Toggle label="Show route guidance in guided scenarios" value={settings.guidanceEnabled} onChange={settings.setGuidanceEnabled} />
      </Section>

      <Section title="VR Comfort">
        <Toggle label="Comfort locomotion mode" value={settings.vrComfortMode} onChange={settings.setVrComfortMode} />
      </Section>

      <Section title="Accessibility">
        <Toggle label="High contrast HUD" value={settings.highContrast} onChange={settings.setHighContrast} />
      </Section>

      <button onClick={save} className="mt-4 rounded-md bg-accent px-5 py-2 font-medium">
        Save Preferences
      </button>
      {saved && <span className="ml-3 text-sm text-safe">Saved</span>}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-6 rounded-lg border border-border bg-panel p-4">
      <h2 className="mb-3 text-sm font-semibold uppercase text-gray-400">{title}</h2>
      {children}
    </div>
  );
}

function Slider({ label, value, min = 0, max = 1, onChange }: { label: string; value: number; min?: number; max?: number; onChange: (v: number) => void }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-sm">
        <span>{label}</span>
        <span className="text-gray-400">{value.toFixed(2)}</span>
      </div>
      <input type="range" min={min} max={max} step={0.05} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full" />
    </div>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center justify-between text-sm">
      <span>{label}</span>
      <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4" />
    </label>
  );
}
