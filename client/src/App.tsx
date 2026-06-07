import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { AuthProvider } from "./contexts/AuthContext";
import Home from "./pages/Home";
import Quests from "./pages/Quests";
import QuestDetail from "./pages/QuestDetail";
import Challenge from "./pages/Teams"; // Teams.tsx repurposed as the Challenge page
import Calendar from "./pages/Calendar";
import Leaderboard from "./pages/Leaderboard";
import Profile from "./pages/Profile";
import Community from "./pages/Community";
import Messages from "./pages/Messages";
import GroupChat from "./pages/GroupChat";
import CommunityView from "./pages/CommunityView";
import Friends from "./pages/Friends";
import BottomNav from "./components/BottomNav";
import SpotifyCallback from "./pages/SpotifyCallback";

const VideoFeed = lazy(() => import("./pages/VideoFeed"));
const LiveQuestMode = lazy(() => import("./pages/LiveQuestMode"));
const QuestReveal = lazy(() => import("./components/QuestReveal"));

function PageFallback() {
  return (
    <div className="pb-28 px-4 pt-6 text-center text-muted-foreground">
      Loading...
    </div>
  );
}

function Router() {
  return (
    <Switch>
      <Route path={"/"} component={Home} />
      <Route path={"/chat/:id"} component={GroupChat} />
      <Route path={"/messages/:id"} component={Messages} />
      <Route path={"/community-view/:id"} component={CommunityView} />
      <Route path={"/community"} component={Community} />
      <Route path={"/videos"}>
        <Suspense fallback={<PageFallback />}>
          <VideoFeed />
        </Suspense>
      </Route>
      <Route path={"/quests"} component={Quests} />
      <Route path={"/quests/:id"} component={QuestDetail} />
      {/* Group challenge system (repurposed Teams page) */}
      <Route path={"/challenge"} component={Challenge} />
      <Route path={"/teams"} component={Challenge} />
      {/* Shared group calendar */}
      <Route path={"/calendar"} component={Calendar} />
      {/* Full-screen live quest experience */}
      <Route path={"/live-quest"}>
        <Suspense fallback={<PageFallback />}>
          <LiveQuestMode />
        </Suspense>
      </Route>
      <Route path={"/spotify-callback"} component={SpotifyCallback} />
      <Route path={"/quest-reveal"}>
        <Suspense fallback={<PageFallback />}>
          <QuestReveal />
        </Suspense>
      </Route>
      <Route path={"/leaderboard"} component={Leaderboard} />
      <Route path={"/profile"} component={Profile} />
      <Route path={"/friends"} component={Friends} />
      <Route path={"/404"} component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <ThemeProvider defaultTheme="light">
          <TooltipProvider>
          {/* Desktop: centered iPhone frame. Mobile: full-screen app shell. */}
          <div className="simulator-stage relative">
            
            {/* Background branding for desktop view */}
            <div className="hidden md:flex absolute inset-0 pointer-events-none z-0 overflow-hidden">
              {/* Background gradient/glow */}
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-qm-green/10 via-background/5 to-background"></div>
              
              {/* Zymix x QuestMix Logo */}
              <div className="absolute top-16 left-16 xl:top-24 xl:left-24 flex flex-col items-start gap-2 opacity-90">
                <span className="text-white drop-shadow-2xl font-sans tracking-widest text-6xl lg:text-7xl font-black">ZYMIX</span>
                <div className="flex items-center gap-4 ml-4">
                  <span className="text-muted-foreground/40 text-4xl font-light">x</span>
                  <span className="font-['Permanent_Marker'] text-qm-green transform -rotate-3 drop-shadow-[0_0_25px_rgba(34,197,94,0.4)] text-7xl lg:text-8xl">QuestMix</span>
                </div>
              </div>
              
              {/* Decorative elements */}
              <div className="absolute bottom-24 right-24 opacity-20 transform rotate-12">
                <span className="font-['Permanent_Marker'] text-qm-violet text-9xl">QM</span>
              </div>
            </div>

            <div className="iphone-device relative z-10">
              <div className="iphone-screen">
                <div className="iphone-dynamic-island" aria-hidden="true" />
                <Toaster />
                <div className="app-shell max-w-[430px] bg-white">
                  <main className="app-scroll" id="main-content">
                    <Router />
                  </main>
                  <BottomNav />
                </div>
                <div className="iphone-home-indicator" aria-hidden="true" />
              </div>
            </div>
          </div>
          </TooltipProvider>
        </ThemeProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
