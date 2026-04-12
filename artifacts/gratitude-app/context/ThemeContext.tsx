import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useState } from "react";

export type SkinName = "black" | "mint" | "pink" | "blue";

export interface GlassSkin {
  name: SkinName;
  label: string;
  swatch: string;
  bg: string;
  border: string;
  accent: string;
  accentSubtle: string;
}

export const SKINS: GlassSkin[] = [
  {
    name: "black",
    label: "Black",
    swatch: "#1c1c1e",
    bg: "rgba(0,0,0,0.38)",
    border: "rgba(255,255,255,0.22)",
    accent: "#ffffff",
    accentSubtle: "rgba(255,255,255,0.12)",
  },
  {
    name: "mint",
    label: "Mint",
    swatch: "#48D1AA",
    bg: "rgba(72,209,170,0.22)",
    border: "rgba(72,209,170,0.48)",
    accent: "#48D1AA",
    accentSubtle: "rgba(72,209,170,0.18)",
  },
  {
    name: "pink",
    label: "Hot Pink",
    swatch: "#FF1493",
    bg: "rgba(255,20,147,0.22)",
    border: "rgba(255,20,147,0.5)",
    accent: "#FF1493",
    accentSubtle: "rgba(255,20,147,0.18)",
  },
  {
    name: "blue",
    label: "Sky Blue",
    swatch: "#1E90FF",
    bg: "rgba(30,144,255,0.22)",
    border: "rgba(30,144,255,0.5)",
    accent: "#1E90FF",
    accentSubtle: "rgba(30,144,255,0.18)",
  },
];

interface ThemeContextValue {
  skin: GlassSkin;
  setSkin: (name: SkinName) => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue>({
  skin: SKINS[0],
  setSkin: async () => {},
});

const STORAGE_KEY = "argg_skin";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [skinName, setSkinName] = useState<SkinName>("black");

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((saved) => {
      if (saved && SKINS.find((s) => s.name === saved)) {
        setSkinName(saved as SkinName);
      }
    });
  }, []);

  const setSkin = async (name: SkinName) => {
    setSkinName(name);
    await AsyncStorage.setItem(STORAGE_KEY, name);
  };

  const skin = SKINS.find((s) => s.name === skinName) ?? SKINS[0];

  return (
    <ThemeContext.Provider value={{ skin, setSkin }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
