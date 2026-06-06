import { useLocation } from "wouter";
import { MessageSquare, Flame, Play, Compass, User } from "lucide-react";

const tabs = [
  { path: "/", icon: MessageSquare, label: "Home" },
  { path: "/community", icon: Flame, label: "The Mix" },
  { path: "/videos", icon: Play, label: "Videos" },
  { path: "/quests", icon: Compass, label: "Discover" },
  { path: "/profile", icon: User, label: "Me" },
] as const;

function isTabActive(path: string, location: string): boolean {
  if (path === "/") {
    return (
      location === "/" ||
      location.startsWith("/messages") ||
      location.startsWith("/chat/") ||
      location.startsWith("/community-view/")
    );
  }
  if (path === "/community") {
    return location === "/community";
  }
  return location === path || location.startsWith(`${path}/`);
}

export default function BottomNav() {
  const [location, setLocation] = useLocation();

  return (
    <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] bg-white/95 backdrop-blur-md border-t border-border z-50 safe-area-bottom">
      <div className="flex items-center justify-around py-2 px-1">
        {tabs.map((tab) => {
          const isActive = isTabActive(tab.path, location);
          const Icon = tab.icon;
          return (
            <button
              key={tab.path}
              onClick={() => setLocation(tab.path)}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl transition-spring active:scale-[0.98] ${
                isActive
                  ? "text-[var(--qm-green)]"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <div
                className={`p-1 rounded-full transition-spring ${
                  isActive ? "bg-[var(--qm-green-light)]" : ""
                }`}
              >
                <Icon size={18} strokeWidth={isActive ? 2.5 : 1.8} />
              </div>
              <span className="text-[9px] font-medium">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
