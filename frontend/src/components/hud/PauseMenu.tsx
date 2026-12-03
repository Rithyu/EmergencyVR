interface PauseMenuProps {
  onResume: () => void;
  onRestart: () => void;
  onExit: () => void;
}

export default function PauseMenu({ onResume, onRestart, onExit }: PauseMenuProps) {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-black/70">
      <div className="w-80 rounded-xl border border-border bg-panel p-6 text-center">
        <h2 className="mb-4 text-xl font-semibold">Paused</h2>
        <div className="flex flex-col gap-2">
          <button onClick={onResume} className="rounded-md bg-accent px-4 py-2 font-medium hover:bg-blue-600">
            Resume
          </button>
          <button onClick={onRestart} className="rounded-md bg-panel2 px-4 py-2 font-medium hover:bg-border">
            Restart Scenario
          </button>
          <button onClick={onExit} className="rounded-md bg-panel2 px-4 py-2 font-medium hover:bg-border">
            Exit to Scenario Selection
          </button>
        </div>
      </div>
    </div>
  );
}
