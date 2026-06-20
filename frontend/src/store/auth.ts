"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

interface AuthState {
  token: string | null;
  username: string | null;
  hydrated: boolean;
  setAuth: (token: string, username: string) => void;
  logout: () => void;
  setHydrated: () => void;
}

export const useAuth = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      username: null,
      hydrated: false,
      setAuth: (token, username) => set({ token, username }),
      logout: () => set({ token: null, username: null }),
      setHydrated: () => set({ hydrated: true }),
    }),
    {
      name: "kscribe-auth",
      onRehydrateStorage: () => (state) => state?.setHydrated(),
    }
  )
);

// Non-hook accessor for the API client / WebSocket URL building.
export const getToken = () => useAuth.getState().token;
