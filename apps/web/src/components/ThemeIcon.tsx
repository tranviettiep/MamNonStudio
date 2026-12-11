import React from "react";
import {
  Backpack,
  BookOpen,
  Briefcase,
  Droplet,
  Flower2,
  Home,
  PawPrint,
  School,
  Smile,
  Sparkles,
  TrafficCone,
  Trees,
} from "lucide-react";
import type { ThemeIconKey } from "@mamnonstudio/shared";

interface ThemeIconProps {
  iconKey?: ThemeIconKey | string;
  size?: number;
  className?: string;
}

export const ThemeIcon: React.FC<ThemeIconProps> = ({ iconKey, size = 18, className = "" }) => {
  switch (iconKey) {
    case "school":
      return <School size={size} className={className} />;
    case "child":
      return <Smile size={size} className={className} />;
    case "home":
      return <Home size={size} className={className} />;
    case "briefcase":
      return <Briefcase size={size} className={className} />;
    case "paw":
      return <PawPrint size={size} className={className} />;
    case "sparkles":
      return <Sparkles size={size} className={className} />;
    case "trees":
      return <Trees size={size} className={className} />;
    case "traffic":
      return <TrafficCone size={size} className={className} />;
    case "droplet":
      return <Droplet size={size} className={className} />;
    case "flower":
      return <Flower2 size={size} className={className} />;
    case "backpack":
      return <Backpack size={size} className={className} />;
    default:
      return <BookOpen size={size} className={className} />;
  }
};
