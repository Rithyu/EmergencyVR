import { create } from "zustand";
import { persist } from "zustand/middleware";

interface TraineeState {
  traineeId: number | null;
  traineeName: string | null;
  setTrainee: (id: number, name: string) => void;
  clearTrainee: () => void;
}

export const useTraineeStore = create<TraineeState>()(
  persist(
    (set) => ({
      traineeId: null,
      traineeName: null,
      setTrainee: (id, name) => set({ traineeId: id, traineeName: name }),
      clearTrainee: () => set({ traineeId: null, traineeName: null }),
    }),
    { name: "emergencyvr-trainee" },
  ),
);
