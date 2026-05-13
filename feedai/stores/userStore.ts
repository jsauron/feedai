import type { Session, User } from '@supabase/supabase-js';
import { create } from 'zustand';

type UserState = {
  session: Session | null;
  user: User | null;
  isLoading: boolean;
  setSession: (session: Session | null) => void;
  setLoading: (value: boolean) => void;
  clear: () => void;
};

export const useUserStore = create<UserState>((set) => ({
  session: null,
  user: null,
  isLoading: true,
  setSession: (session) => set({ session, user: session?.user ?? null, isLoading: false }),
  setLoading: (value) => set({ isLoading: value }),
  clear: () => set({ session: null, user: null, isLoading: false }),
}));
