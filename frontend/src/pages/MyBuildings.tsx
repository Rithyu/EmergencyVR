import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { api, ApiError } from "@/services/api";
import type { BuildingDetail, BuildingSummary, BuildingValidateResult } from "@/types/api";

const EXAMPLE_GRAPH = `{
  "floor_height": 4.0,
  "rooms": [
    { "id": "living_room", "name": "Living Room", "floor": 0, "rect": [0, 0, 6, 6], "flammable": "medium", "fuel": 0.5 },
    { "id": "kitchen", "name": "Kitchen", "floor": 0, "rect": [6, 0, 10, 6], "flammable": "high", "fuel": 0.8 }
  ],
  "corridors": [
    { "id": "hallway", "floor": 0, "rect": [0, 6, 10, 8] }
  ],
  "nodes": [
    { "id": "living_room", "type": "room", "floor": 0, "pos": [3, 0, 3] },
    { "id": "kitchen", "type": "room", "floor": 0, "pos": [8, 0, 3] },
    { "id": "hallway", "type": "corridor", "floor": 0, "pos": [5, 0, 7] },
    { "id": "front_door", "type": "exit", "floor": 0, "pos": [5, 0, 10], "name": "Front Door" },
    { "id": "assembly", "type": "assembly", "floor": 0, "pos": [5, 0, 20], "name": "Assembly Point" }
  ],
  "edges": [
    { "id": "e1", "a": "living_room", "b": "hallway", "type": "door", "door_pos": [3, 0, 6] },
    { "id": "e2", "a": "kitchen", "b": "hallway", "type": "door", "door_pos": [8, 0, 6] },
    { "id": "e3", "a": "hallway", "b": "front_door", "type": "open" },
    { "id": "e4", "a": "front_door", "b": "assembly", "type": "open" }
  ]
}`;

export default function MyBuildings() {
  const navigate = useNavigate();
  const [buildings, setBuildings] = useState<BuildingSummary[]>([]);
  const [listError, setListError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [graphText, setGraphText] = useState(EXAMPLE_GRAPH);
  const [validation, setValidation] = useState<BuildingValidateResult | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selected, setSelected] = useState<BuildingDetail | null>(null);

  function refreshBuildings() {
    api
      .listBuildings()
      .then((b) => setBuildings(b.filter((x) => !x.is_builtin)))
      .catch((e) => setListError(e.message));
  }

  useEffect(() => {
    refreshBuildings();
  }, []);

  useEffect(() => {
    if (!selectedId) {
      setSelected(null);
      return;
    }
    api.getBuilding(selectedId).then(setSelected).catch(() => setSelected(null));
  }, [selectedId]);

  function parseGraph(): Record<string, any> | null {
    try {
      const parsed = JSON.parse(graphText);
      setParseError(null);
      return parsed;
    } catch (e: any) {
      setParseError(`Invalid JSON: ${e.message}`);
      setValidation(null);
      return null;
    }
  }

  async function handleValidate() {
    const graph = parseGraph();
    if (!graph) return;
    try {
      const result = await api.validateBuilding(graph);
      setValidation(result);
    } catch (e: any) {
      setParseError(e.message ?? "Validation request failed");
    }
  }

  async function handleSave() {
    const graph = parseGraph();
    if (!graph) return;
    setSaving(true);
    setSaveError(null);
    try {
      const result = await api.validateBuilding(graph);
      setValidation(result);
      if (!result.valid) {
        setSaving(false);
        return;
      }
      const building = await api.createBuilding(name || "My Building", description, graph);
      refreshBuildings();
      setSelectedId(building.id);
      setName("");
      setDescription("");
    } catch (e: any) {
      setSaveError(e instanceof ApiError ? e.message : (e.message ?? "Failed to save building"));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    await api.deleteBuilding(id);
    if (selectedId === id) setSelectedId(null);
    refreshBuildings();
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setGraphText(String(reader.result ?? ""));
    reader.readAsText(file);
  }

  return (
    <div className="mx-auto max-w-5xl p-8">
      <h1 className="mb-1 text-2xl font-semibold">My Buildings</h1>
      <p className="mb-8 text-gray-400">
        Upload a blueprint of your own building (as JSON - see the example below for the format) to run the same
        fire/smoke evacuation training on it, and find the most viable route out of that building.
      </p>

      <div className="grid grid-cols-2 gap-6">
        <section className="rounded-lg border border-border bg-panel p-5">
          <h2 className="mb-3 text-lg font-semibold">Upload a blueprint</h2>
          <label className="mb-1 block text-sm text-gray-400">Building name</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. My House"
            className="mb-3 w-full rounded-md border border-border bg-panel2 px-3 py-2 text-sm"
          />
          <label className="mb-1 block text-sm text-gray-400">Description (optional)</label>
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="mb-3 w-full rounded-md border border-border bg-panel2 px-3 py-2 text-sm"
          />
          <label className="mb-1 block text-sm text-gray-400">
            Blueprint JSON (rooms / nodes / edges - upload a file or paste it)
          </label>
          <input type="file" accept=".json" onChange={handleFileUpload} className="mb-2 text-sm" />
          <textarea
            value={graphText}
            onChange={(e) => {
              setGraphText(e.target.value);
              setValidation(null);
            }}
            rows={14}
            className="mb-3 w-full rounded-md border border-border bg-panel2 px-3 py-2 font-mono text-xs"
          />
          {parseError && <p className="mb-2 text-sm text-danger">{parseError}</p>}

          <div className="flex gap-3">
            <button onClick={handleValidate} className="rounded-md bg-panel2 px-4 py-2 text-sm hover:bg-border">
              Validate
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="rounded-md bg-accent px-4 py-2 text-sm font-medium hover:bg-blue-600 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Building"}
            </button>
          </div>

          {validation && (
            <div className={`mt-3 rounded-md border p-3 text-sm ${validation.valid ? "border-safe text-safe" : "border-danger text-danger"}`}>
              {validation.valid ? (
                <p>
                  Looks good - {validation.room_count} rooms across {validation.floor_count} floor(s), {validation.exit_count} exit(s),{" "}
                  {validation.assembly_count} assembly point(s).
                </p>
              ) : (
                <ul className="list-inside list-disc space-y-1">
                  {validation.errors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {saveError && <p className="mt-2 text-sm text-danger">{saveError}</p>}
        </section>

        <section className="rounded-lg border border-border bg-panel p-5">
          <h2 className="mb-3 text-lg font-semibold">Saved buildings</h2>
          {listError && <p className="text-danger">{listError}</p>}
          {buildings.length === 0 && <p className="text-sm text-gray-400">No custom buildings yet - upload one on the left.</p>}
          <div className="space-y-2">
            {buildings.map((b) => (
              <div
                key={b.id}
                className={`flex items-center justify-between rounded-md border px-3 py-2 ${
                  selectedId === b.id ? "border-accent" : "border-border"
                }`}
              >
                <button className="flex-1 text-left" onClick={() => setSelectedId(b.id)}>
                  <div className="font-medium">{b.name}</div>
                  <div className="text-xs text-gray-400">
                    {b.room_count} rooms · {b.floor_count} floor(s)
                  </div>
                </button>
                <button onClick={() => handleDelete(b.id)} className="ml-2 text-xs text-danger hover:underline">
                  Delete
                </button>
              </div>
            ))}
          </div>

          {selected && <ScenarioCreator building={selected} onCreated={(id) => navigate(`/simulation/${id}`)} />}
        </section>
      </div>
    </div>
  );
}

function ScenarioCreator({ building, onCreated }: { building: BuildingDetail; onCreated: (scenarioId: string) => void }) {
  const rooms = building.rooms.filter((r) => r.flammable !== "none");
  const [fireRoomId, setFireRoomId] = useState(rooms[0]?.id ?? building.rooms[0]?.id ?? "");
  const [spawnRoomId, setSpawnRoomId] = useState(building.rooms[0]?.id ?? "");
  const [difficulty, setDifficulty] = useState<"beginner" | "intermediate" | "advanced">("intermediate");
  const [npcCount, setNpcCount] = useState(2);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate() {
    if (!fireRoomId || !spawnRoomId) return;
    setCreating(true);
    setError(null);
    try {
      const scenario = await api.createBuildingScenario(building.id, {
        name: `${building.name} Evacuation Drill`,
        difficulty,
        guided: true,
        objectives: ["Evacuate to the assembly point before conditions become critical"],
        estimated_minutes: 5,
        fire_sources: [{ node_id: fireRoomId }],
        npc_count: npcCount,
        npc_spawn_node: spawnRoomId,
        smoke_generation_rate: 0.3,
        requires_equipment_interaction: false,
      });
      onCreated(scenario.id);
    } catch (e: any) {
      setError(e.message ?? "Failed to create scenario");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="mt-5 rounded-md border border-border bg-panel2 p-4">
      <h3 className="mb-2 font-medium">Create a drill for {building.name}</h3>

      <label className="mb-1 block text-xs text-gray-400">Fire starts in</label>
      <select value={fireRoomId} onChange={(e) => setFireRoomId(e.target.value)} className="mb-3 w-full rounded-md border border-border bg-panel px-2 py-1 text-sm">
        {building.rooms.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name} ({r.flammable})
          </option>
        ))}
      </select>

      <label className="mb-1 block text-xs text-gray-400">You start in</label>
      <select value={spawnRoomId} onChange={(e) => setSpawnRoomId(e.target.value)} className="mb-3 w-full rounded-md border border-border bg-panel px-2 py-1 text-sm">
        {building.rooms.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name}
          </option>
        ))}
      </select>

      <label className="mb-1 block text-xs text-gray-400">Difficulty</label>
      <select
        value={difficulty}
        onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}
        className="mb-3 w-full rounded-md border border-border bg-panel px-2 py-1 text-sm"
      >
        <option value="beginner">Beginner (fewer hazards)</option>
        <option value="intermediate">Intermediate</option>
        <option value="advanced">Advanced</option>
      </select>

      <label className="mb-1 block text-xs text-gray-400">Simulated occupants: {npcCount}</label>
      <input type="range" min={0} max={8} value={npcCount} onChange={(e) => setNpcCount(Number(e.target.value))} className="mb-3 w-full" />

      {error && <p className="mb-2 text-sm text-danger">{error}</p>}
      <button
        onClick={handleCreate}
        disabled={creating}
        className="w-full rounded-md bg-accent px-4 py-2 text-sm font-medium hover:bg-blue-600 disabled:opacity-50"
      >
        {creating ? "Starting..." : "Start Evacuation Drill"}
      </button>
    </div>
  );
}
