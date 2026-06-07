import type { ReactElement } from "react";
import { useLocation } from "wouter";

// Zymix bottom-nav icons — custom inline SVG matching the provided icon set.
// stroke/fill use currentColor so the parent text color drives the active
// (green) vs inactive (dark) state.
type IconProps = { size?: number; strokeWidth?: number; className?: string };

/** Chat bubble with a Zymix swirl inside (Home). */
function ChatSwirlIcon({ size = 22, strokeWidth = 1.8, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
      <path d="M13.9 9.4a3 3 0 1 0 1 3" />
      <path d="M11.3 12.7a1.4 1.4 0 1 1 1.4-0.9" />
    </svg>
  );
}

/** Ringed planet / Saturn (The Mix · community). */
function PlanetIcon({ size = 22, strokeWidth = 1.8, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <circle cx="12" cy="12" r="5" />
      <ellipse cx="12" cy="12" rx="9.4" ry="3.3" transform="rotate(-25 12 12)" />
    </svg>
  );
}

/** Play in a circle (Videos). */
function PlayIcon({ size = 22, strokeWidth = 1.8, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M10.2 8.6v6.8l5.6-3.4z" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** 2x2 rounded squares, solid (Discover · quests). */
function GridIcon({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
      <rect x="4" y="4" width="7.2" height="7.2" rx="2.2" />
      <rect x="12.8" y="4" width="7.2" height="7.2" rx="2.2" />
      <rect x="4" y="12.8" width="7.2" height="7.2" rx="2.2" />
      <rect x="12.8" y="12.8" width="7.2" height="7.2" rx="2.2" />
    </svg>
  );
}

/** Person inside a circle (Me · profile). */
function UserCircleIcon({ size = 22, strokeWidth = 1.8, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="10" r="3.1" />
      <path d="M18 19.2a6 6 0 0 0-12 0" />
    </svg>
  );
}

type Tab = {
  path: string;
  label: string;
  Icon: (props: IconProps) => ReactElement;
  badge?: boolean;
};

const tabs: Tab[] = [
  { path: "/", label: "Chats", Icon: ChatSwirlIcon, badge: true },
  { path: "/community", label: "Community", Icon: PlanetIcon },
  { path: "/videos", label: "Videos", Icon: PlayIcon },
  { path: "/quests", label: "Quests", Icon: GridIcon },
  { path: "/profile", label: "Profile", Icon: UserCircleIcon },
];

function isTabActive(path: string, location: string): boolean {
  if (path === "/") {
    return location === "/" || location.startsWith("/community-view/");
  }
  if (path === "/community") {
    return location === "/community";
  }
  return location === path || location.startsWith(`${path}/`);
}

function shouldHideNav(location: string): boolean {
  return location.startsWith("/chat/") || location.startsWith("/messages/");
}

export default function BottomNav() {
  const [location, setLocation] = useLocation();

  if (shouldHideNav(location)) {
    return null;
  }

  return (
    <nav className="app-bottom-nav z-50 safe-area-bottom" aria-label="Main navigation">
      <div className="flex items-center justify-around py-2 px-4 bg-white rounded-[28px] shadow-[0_2px_12px_rgba(0,0,0,0.08)]">
        {tabs.map((tab) => {
          const isActive = isTabActive(tab.path, location);
          const Icon = tab.Icon;
          return (
            <button
              key={tab.path}
              onClick={() => setLocation(tab.path)}
              aria-label={tab.badge ? `${tab.label}, unread updates` : tab.label}
              aria-current={isActive ? "page" : undefined}
              className="flex items-center justify-center w-11 h-11 transition-zymix active:scale-[0.96]"
            >
              <div
                className={`relative flex items-center justify-center w-11 h-11 rounded-full transition-zymix ${
                  isActive ? "bg-[#DCFCE7]" : ""
                }`}
              >
                <Icon
                  size={22}
                  strokeWidth={isActive ? 2.1 : 1.8}
                  className={`transition-zymix ${
                    isActive ? "text-[#22C55E]" : "text-[#1F2937]"
                  }`}
                />
                {tab.badge && (
                  <>
                    <span
                      className="absolute top-1.5 right-2 w-2.5 h-2.5 rounded-full bg-[#EF4444] ring-2 ring-white"
                      aria-hidden="true"
                    />
                    <span className="sr-only">Unread updates</span>
                  </>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
