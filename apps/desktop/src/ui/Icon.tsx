import {
  ArrowLeft,
  Play,
  Pause,
  Diamond,
  ArrowUp,
  Keyboard,
  PanelsTopLeft,
  Maximize,
  LayoutGrid,
  List,
  Undo2,
  Redo2,
  Scissors,
  PanelLeftClose,
  PanelRightClose,
  FoldHorizontal,
  Copy,
  Trash2,
  Magnet,
  Lock,
  LockOpen,
  EyeOff,
  Eye,
  VolumeX,
  Volume2,
  Clapperboard,
} from "lucide-react";

const icons = {
  play: Play,
  pause: Pause,
  marker: Diamond,
  logo: Clapperboard,
  back: ArrowLeft,
  up: ArrowUp,
  keys: Keyboard,
  pane: PanelsTopLeft,
  full: Maximize,
  grid: LayoutGrid,
  list: List,
  undo: Undo2,
  redo: Redo2,
  cut: Scissors,
  trimLeft: PanelLeftClose,
  trimRight: PanelRightClose,
  join: FoldHorizontal,
  copy: Copy,
  trash: Trash2,
  snap: Magnet,
  lock: Lock,
  unlock: LockOpen,
  off: EyeOff,
  eye: Eye,
  muted: VolumeX,
  volume: Volume2,
};
export type Icon = keyof typeof icons;
export function Glyph({
  icon,
  size = "default",
}: {
  icon: Icon;
  size?: "sm" | "default" | "lg";
}) {
  const Symbol = icons[icon];
  return (
    <Symbol
      aria-hidden
      className={
        { sm: "size-icon-sm", default: "size-icon", lg: "size-icon-lg" }[size]
      }
      strokeWidth={1.75}
    />
  );
}
