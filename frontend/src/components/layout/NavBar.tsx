import { NavLink } from "react-router-dom";

import { useTraineeStore } from "@/stores/traineeStore";

const LINKS = [
  { to: "/dashboard", label: "Dashboard" },
  { to: "/scenarios", label: "Scenarios" },
  { to: "/my-buildings", label: "My Buildings" },
  { to: "/research", label: "Research" },
  { to: "/settings", label: "Settings" },
];

export default function NavBar() {
  const { traineeName, clearTrainee } = useTraineeStore();

  return (
    <header className="flex h-14 items-center justify-between border-b border-border bg-panel px-6">
      <div className="flex items-center gap-8">
        <span className="font-semibold tracking-tight">EmergencyVR Training</span>
        <nav className="flex gap-4 text-sm text-gray-300">
          {LINKS.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) => (isActive ? "text-white" : "text-gray-400 hover:text-white")}
            >
              {l.label}
            </NavLink>
          ))}
        </nav>
      </div>
      {traineeName && (
        <div className="flex items-center gap-3 text-sm text-gray-400">
          <span>{traineeName}</span>
          <button onClick={clearTrainee} className="rounded border border-border px-2 py-1 text-xs hover:bg-panel2">
            Switch profile
          </button>
        </div>
      )}
    </header>
  );
}
