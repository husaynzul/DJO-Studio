import { useEffect } from "react";
import { Switch, Route, Router as WouterRouter, Redirect, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { AppLayout } from "@/components/layout/AppLayout";
import { useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";

import Login from "@/pages/login";
import Dashboard from "@/pages/dashboard";
import ContentPipeline from "@/pages/content/pipeline";
import AnalyticsPerformance from "@/pages/analytics/performance";
import ScriptStudio from "@/pages/scripts/[id]";
import AiAnalysis from "@/pages/ai/analysis";
import AiIdeas from "@/pages/ai/ideas";
import AiScriptAnalysis from "@/pages/ai/script-analysis";
import AiThumbnails from "@/pages/ai/thumbnails";
import AiSeo from "@/pages/ai/seo";
import AdminDashboard from "@/pages/admin/dashboard";
import AdminUsers from "@/pages/admin/users";
import AdminSubscriptionRequests from "@/pages/admin/subscription-requests";
import AdminSystemHealth from "@/pages/admin/system-health";
import ResearchCompetitors from "@/pages/research/competitors";
import ResearchTrending from "@/pages/research/trending";
import ResearchKeywords from "@/pages/research/keywords";
import Subscription from "@/pages/plan/subscription";
import Billing from "@/pages/plan/billing";
import AnalyticsAudience from "@/pages/analytics/audience";
import AnalyticsTraffic from "@/pages/analytics/traffic-sources";
import AnalyticsEngagement from "@/pages/analytics/engagement";
import AnalyticsMonetization from "@/pages/analytics/monetization";
import AnalyticsRealtime from "@/pages/analytics/realtime";
import VideoAnalytics from "@/pages/analytics/video";
import ScriptsList from "@/pages/content/scripts";
import ContentCalendar from "@/pages/content/calendar";

const Placeholder = ({ title }: { title: string }) => (
  <div className="flex items-center justify-center h-64 text-muted-foreground border border-dashed border-border rounded-lg">{title}</div>
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
});

function ProtectedRoute({ component: Component, ...rest }: any) {
  const { data: user, isLoading, error } = useGetMe({ query: { retry: false, queryKey: getGetMeQueryKey() } });
  const [_, setLocation] = useLocation();

  useEffect(() => {
    if (!isLoading && (!user || (error as any)?.status === 401)) {
      setLocation("/login");
    }
  }, [isLoading, user, error, setLocation]);

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#0a0a0a]">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user || (error as any)?.status === 401) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#0a0a0a]">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <AppLayout>
      <Component {...rest} />
    </AppLayout>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/" component={() => <Redirect to="/dashboard" />} />
      <Route path="/admin" component={() => <Redirect to="/admin/dashboard" />} />
      <Route path="/dashboard" component={() => <ProtectedRoute component={Dashboard} />} />

      {/* Analytics */}
      <Route path="/analytics/performance" component={() => <ProtectedRoute component={AnalyticsPerformance} />} />
      <Route path="/analytics/realtime" component={() => <ProtectedRoute component={AnalyticsRealtime} />} />
      <Route path="/analytics/audience" component={() => <ProtectedRoute component={AnalyticsAudience} />} />
      <Route path="/analytics/traffic-sources" component={() => <ProtectedRoute component={AnalyticsTraffic} />} />
      <Route path="/analytics/engagement" component={() => <ProtectedRoute component={AnalyticsEngagement} />} />
      <Route path="/analytics/monetization" component={() => <ProtectedRoute component={AnalyticsMonetization} />} />
      <Route path="/analytics/video/:videoId" component={() => <ProtectedRoute component={VideoAnalytics} />} />

      {/* Content */}
      <Route path="/content/pipeline" component={() => <ProtectedRoute component={ContentPipeline} />} />
      <Route path="/content/scripts" component={() => <ProtectedRoute component={ScriptsList} />} />
      <Route path="/content/thumbnails" component={() => <ProtectedRoute component={() => <Placeholder title="Thumbnails Gallery" />} />} />
      <Route path="/content/upload" component={() => <ProtectedRoute component={() => <Placeholder title="Upload Manager" />} />} />
      <Route path="/content/calendar" component={() => <ProtectedRoute component={ContentCalendar} />} />
      <Route path="/scripts/:id" component={() => <ProtectedRoute component={ScriptStudio} />} />

      {/* AI Tools */}
      <Route path="/ai/analysis" component={() => <ProtectedRoute component={AiAnalysis} />} />
      <Route path="/ai/ideas" component={() => <ProtectedRoute component={AiIdeas} />} />
      <Route path="/ai/script-analysis" component={() => <ProtectedRoute component={AiScriptAnalysis} />} />
      <Route path="/ai/thumbnails" component={() => <ProtectedRoute component={AiThumbnails} />} />
      <Route path="/ai/video" component={() => <ProtectedRoute component={() => <Placeholder title="Video Generation" />} />} />
      <Route path="/ai/seo" component={() => <ProtectedRoute component={AiSeo} />} />

      {/* Research */}
      <Route path="/research/competitors" component={() => <ProtectedRoute component={ResearchCompetitors} />} />
      <Route path="/research/trending" component={() => <ProtectedRoute component={ResearchTrending} />} />
      <Route path="/research/keywords" component={() => <ProtectedRoute component={ResearchKeywords} />} />

      {/* Plan */}
      <Route path="/plan/subscription" component={() => <ProtectedRoute component={Subscription} />} />
      <Route path="/plan/billing" component={() => <ProtectedRoute component={Billing} />} />
      <Route path="/plan/active" component={() => <ProtectedRoute component={() => <Placeholder title="Active Subscription" />} />} />

      {/* Account */}
      <Route path="/account/integrations" component={() => <ProtectedRoute component={() => <Placeholder title="API Integrations" />} />} />
      <Route path="/account/profile" component={() => <ProtectedRoute component={() => <Placeholder title="Profile Settings" />} />} />
      <Route path="/account/settings" component={() => <ProtectedRoute component={() => <Placeholder title="App Settings" />} />} />
      <Route path="/account/help" component={() => <ProtectedRoute component={() => <Placeholder title="Help & Support" />} />} />

      {/* Admin */}
      <Route path="/admin/dashboard" component={() => <ProtectedRoute component={AdminDashboard} />} />
      <Route path="/admin/users" component={() => <ProtectedRoute component={AdminUsers} />} />
      <Route path="/admin/subscription-requests" component={() => <ProtectedRoute component={AdminSubscriptionRequests} />} />
      <Route path="/admin/system-health" component={() => <ProtectedRoute component={AdminSystemHealth} />} />

      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <div className="dark">
            <Router />
          </div>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
