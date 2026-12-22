import { Check } from "lucide-react";
import { tap } from "@/lib/haptics";

type Option = { id: string; label: string };

type Props = {
  options: Option[];
  selected: string | null;
  onSelect: (id: string) => void;
};

export default function SpotFlagPicker({ options, selected, onSelect }: Props) {
  return (
    <div>
      <p id="spot-flag-heading" className="text-xs font-semibold uppercase tracking-widest mb-1" style={{ color: "var(--text-muted)" }}>
        What was the biggest giveaway?
      </p>
      <p className="text-xs mb-3" style={{ color: "var(--text-muted)" }}>
        Pick one. Optional.
      </p>
      <div className="space-y-2" role="radiogroup" aria-labelledby="spot-flag-heading">
        {options.map(({ id, label }) => {
          const isSelected = selected === id;
          return (
            <button
              key={id}
              onClick={() => { tap(); onSelect(id); }}
              role="radio"
              aria-checked={isSelected}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl border-2 text-left transition-colors duration-150 active:scale-[0.98]"
              style={{
                borderColor: isSelected ? "var(--accent)" : "var(--border)",
                background: isSelected ? "rgba(13,31,60,0.12)" : "var(--surface)",
              }}
            >
              <div
                className="w-5 h-5 rounded-full border-2 shrink-0 flex items-center justify-center"
                style={{
                  borderColor: isSelected ? "var(--accent)" : "var(--border)",
                  background: isSelected ? "var(--accent)" : "transparent",
                }}
              >
                {isSelected && <Check size={12} strokeWidth={3} style={{ color: "var(--on-accent)" }} />}
              </div>
              <span className="text-sm font-medium" style={{ color: isSelected ? "var(--accent)" : "var(--text)" }}>
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
