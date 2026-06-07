import { ChevronRight } from "lucide-react";

interface DiscoverRowProps {
  emoji: string;
  name: string;
  tagline?: string;
  onOpen: () => void;
  /** Optional CTA pill text. When set, replaces the chevron with a green pill. */
  cta?: string;
}

export default function DiscoverRow({ emoji, name, tagline, onOpen, cta }: DiscoverRowProps) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="w-full flex items-center gap-3 px-4 py-3 text-left active:opacity-80 transition-opacity duration-150"
    >
      <div className="relative flex-shrink-0">
        <div className="w-12 h-12 rounded-xl bg-[#F5F5F7] flex items-center justify-center text-2xl">
          {emoji}
        </div>
        <span className="absolute top-0 right-0 w-2.5 h-2.5 rounded-full bg-pink-500 border-2 border-white" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-[15px] text-black truncate">{name}</p>
        {tagline && <p className="text-xs text-gray-500 truncate">{tagline}</p>}
      </div>
      {cta ? (
        <span className="flex-shrink-0 bg-[#22C55E] text-white text-xs font-semibold rounded-full px-3 py-1.5">
          {cta}
        </span>
      ) : (
        <ChevronRight size={20} className="text-gray-400 flex-shrink-0" />
      )}
    </button>
  );
}
