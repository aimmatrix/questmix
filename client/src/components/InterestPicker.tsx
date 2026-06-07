import { CATEGORIES } from "@/lib/data";
import { toast } from "sonner";

interface InterestPickerProps {
  /** Currently selected category ids. */
  selected: string[];
  /** Called with the next selection whenever a chip is toggled. */
  onChange: (next: string[]) => void;
  /** Optional cap on how many can be selected. */
  max?: number;
}

/**
 * Reusable category toggle grid. Renders every CATEGORY as a tappable chip;
 * selected chips go green, the rest stay neutral. Respects an optional `max`.
 */
export default function InterestPicker({ selected, onChange, max }: InterestPickerProps) {
  const toggle = (id: string) => {
    const isSelected = selected.includes(id);
    if (isSelected) {
      onChange(selected.filter((s) => s !== id));
      return;
    }
    if (max !== undefined && selected.length >= max) {
      toast(`Pick up to ${max} — deselect one first`);
      return;
    }
    onChange([...selected, id]);
  };

  return (
    <div className="flex flex-wrap gap-2">
      {CATEGORIES.map((cat) => {
        const isSelected = selected.includes(cat.id);
        return (
          <button
            key={cat.id}
            type="button"
            onClick={() => toggle(cat.id)}
            aria-pressed={isSelected}
            className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium active:scale-[0.97] transition-all duration-200 ease-out ${
              isSelected
                ? "bg-[#22C55E] text-white"
                : "bg-[#F5F5F7] text-gray-700"
            }`}
          >
            <span className="text-base leading-none">{cat.icon}</span>
            <span>{cat.name}</span>
          </button>
        );
      })}
    </div>
  );
}
