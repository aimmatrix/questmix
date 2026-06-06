import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import Quests from "./pages/Quests";
import QuestDetail from "./pages/QuestDetail";
import Teams from "./pages/Teams";
import Leaderboard from "./pages/Leaderboard";
import Profile from "./pages/Profile";
import Community from "./pages/Community";
import Messages from "./pages/Messages";
import GroupChat from "./pages/GroupChat";
import CommunityView from "./pages/CommunityView";
import BottomNav from "./components/BottomNav";

const VideoFeed = lazy(() => import("./pages/VideoFeed"));

function VideoFeedFallback() {
  return (
    <div className="pb-24 px-4 pt-6 text-center text-muted-foreground">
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
        <Suspense fallback={<VideoFeedFallback />}>
          <VideoFeed />
        </Suspense>
      </Route>
      <Route path={"/quests"} component={Quests} />
      <Route path={"/quests/:id"} component={QuestDetail} />
      <Route path={"/teams"} component={Teams} />
      <Route path={"/leaderboard"} component={Leaderboard} />
      <Route path={"/profile"} component={Profile} />
      <Route path={"/404"} component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster />
          <div className="app-shell bg-background">
            <Router />
            <BottomNav />
          </div>
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
