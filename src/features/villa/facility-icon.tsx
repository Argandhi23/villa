import {
  BabyIcon,
  BathIcon,
  BedDoubleIcon,
  CarIcon,
  CheckIcon,
  CircleParkingIcon,
  CoffeeIcon,
  DumbbellIcon,
  FlameIcon,
  HomeIcon,
  KeyRoundIcon,
  LockIcon,
  MountainIcon,
  MusicIcon,
  PawPrintIcon,
  RefrigeratorIcon,
  ShieldCheckIcon,
  ShowerHeadIcon,
  SofaIcon,
  SparklesIcon,
  SunIcon,
  TreesIcon,
  TvIcon,
  UtensilsCrossedIcon,
  UtensilsIcon,
  WavesIcon,
  WifiIcon,
  WindIcon,
} from "lucide-react";

export type FacilityIconKey =
  | "waves"
  | "bed-double"
  | "sofa"
  | "utensils-crossed"
  | "utensils"
  | "wifi"
  | "flame"
  | "car"
  | "bath"
  | "shower-head"
  | "wind"
  | "tv"
  | "trees"
  | "coffee"
  | "sun"
  | "shield-check"
  | "refrigerator"
  | "circle-parking"
  | "mountain"
  | "music"
  | "dumbbell"
  | "baby"
  | "paw-print"
  | "lock"
  | "key-round"
  | "home"
  | "sparkles"
  | "check";

const ICON_KEY_ALIASES: Record<string, FacilityIconKey> = {
  waves: "waves",
  "bed-double": "bed-double",
  sofa: "sofa",
  "utensils-crossed": "utensils-crossed",
  utensils: "utensils",
  wifi: "wifi",
  flame: "flame",
  car: "car",
  bath: "bath",
  "shower-head": "shower-head",
  wind: "wind",
  "air-vent": "wind",
  tv: "tv",
  trees: "trees",
  coffee: "coffee",
  sun: "sun",
  "shield-check": "shield-check",
  shield: "shield-check",
  sparkles: "sparkles",
  refrigerator: "refrigerator",
  "circle-parking": "circle-parking",
  "parking-circle": "circle-parking",
  mountain: "mountain",
  music: "music",
  dumbbell: "dumbbell",
  baby: "baby",
  "paw-print": "paw-print",
  lock: "lock",
  "key-round": "key-round",
  home: "home",
  check: "check",
};

export function resolveFacilityIconKey(iconName: string): FacilityIconKey {
  const normalized = iconName.trim().toLowerCase().replace(/_/g, "-");
  return ICON_KEY_ALIASES[normalized] ?? "check";
}

interface FacilityIconProps {
  name: string;
  className?: string;
}

export function FacilityIcon({ name, className }: FacilityIconProps) {
  const key = resolveFacilityIconKey(name);
  const props = {
    "aria-hidden": true as const,
    strokeWidth: 1.5,
    className,
  };

  switch (key) {
    case "waves":
      return <WavesIcon {...props} />;
    case "bed-double":
      return <BedDoubleIcon {...props} />;
    case "sofa":
      return <SofaIcon {...props} />;
    case "utensils-crossed":
      return <UtensilsCrossedIcon {...props} />;
    case "utensils":
      return <UtensilsIcon {...props} />;
    case "wifi":
      return <WifiIcon {...props} />;
    case "flame":
      return <FlameIcon {...props} />;
    case "car":
      return <CarIcon {...props} />;
    case "bath":
      return <BathIcon {...props} />;
    case "shower-head":
      return <ShowerHeadIcon {...props} />;
    case "wind":
      return <WindIcon {...props} />;
    case "tv":
      return <TvIcon {...props} />;
    case "trees":
      return <TreesIcon {...props} />;
    case "coffee":
      return <CoffeeIcon {...props} />;
    case "sun":
      return <SunIcon {...props} />;
    case "shield-check":
      return <ShieldCheckIcon {...props} />;
    case "refrigerator":
      return <RefrigeratorIcon {...props} />;
    case "circle-parking":
      return <CircleParkingIcon {...props} />;
    case "mountain":
      return <MountainIcon {...props} />;
    case "music":
      return <MusicIcon {...props} />;
    case "dumbbell":
      return <DumbbellIcon {...props} />;
    case "baby":
      return <BabyIcon {...props} />;
    case "paw-print":
      return <PawPrintIcon {...props} />;
    case "lock":
      return <LockIcon {...props} />;
    case "key-round":
      return <KeyRoundIcon {...props} />;
    case "home":
      return <HomeIcon {...props} />;
    case "sparkles":
      return <SparklesIcon {...props} />;
    case "check":
    default:
      return <CheckIcon {...props} />;
  }
}
