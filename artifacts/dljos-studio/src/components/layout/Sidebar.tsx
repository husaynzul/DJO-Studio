import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { useGetMe, useLogout } from "@workspace/api-client-react";
import { 
  LayoutDashboard, 
  BarChart2, Activity, Users, PieChart, MessageSquare, DollarSign,
  KanbanSquare, FileText, Image as ImageIcon, Upload, Calendar,
  Wand2, Lightbulb, CheckSquare, Clapperboard, Search,
  TrendingUp, Key, CreditCard, History, CheckCircle,
  Link as LinkIcon, User, Settings, HelpCircle, LogOut,
  ShieldAlert
} from "lucide-react";

type NavItem = {
  label: string;
  href: string;
  icon: React.ElementType;
};

type NavGroup = {
  title?: string;
  items: NavItem[];
};

const navGroups: NavGroup[] = [
  {
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard }
    ]
  },
  {
    title: "ANALYTICS",
    items: [
      { label: "Performance", href: "/analytics/performance", icon: BarChart2 },
      { label: "Real-time", href: "/analytics/realtime", icon: Activity },
      { label: "Audience", href: "/analytics/audience", icon: Users },
      { label: "Traffic Sources", href: "/analytics/traffic-sources", icon: PieChart },
      { label: "Engagement", href: "/analytics/engagement", icon: MessageSquare },
      { label: "Monetization", href: "/analytics/monetization", icon: DollarSign },
    ]
  },
  {
    title: "CONTENT",
    items: [
      { label: "Content Pipeline", href: "/content/pipeline", icon: KanbanSquare },
      { label: "Scripts", href: "/content/scripts", icon: FileText },
      { label: "Thumbnails", href: "/content/thumbnails", icon: ImageIcon },
      { label: "Upload", href: "/content/upload", icon: Upload },
      { label: "Calendar", href: "/content/calendar", icon: Calendar },
    ]
  },
  {
    title: "AI TOOLS",
    items: [
      { label: "AI Analysis", href: "/ai/analysis", icon: Wand2 },
      { label: "Ideas Generator", href: "/ai/ideas", icon: Lightbulb },
      { label: "Script Analysis", href: "/ai/script-analysis", icon: CheckSquare },
      { label: "Thumbnail Generation", href: "/ai/thumbnails", icon: ImageIcon },
      { label: "Video Generation", href: "/ai/video", icon: Clapperboard },
      { label: "SEO Assistant", href: "/ai/seo", icon: Search },
    ]
  },
  {
    title: "RESEARCH",
    items: [
      { label: "Competitor Analysis", href: "/research/competitors", icon: Users },
      { label: "Trending Topics", href: "/research/trending", icon: TrendingUp },
      { label: "Keyword Research", href: "/research/keywords", icon: Key },
    ]
  },
  {
    title: "PLAN",
    items: [
      { label: "Subscription", href: "/plan/subscription", icon: CreditCard },
      { label: "Billing & History", href: "/plan/billing", icon: History },
      { label: "Active Subscription", href: "/plan/active", icon: CheckCircle },
    ]
  },
  {
    title: "ACCOUNT",
    items: [
      { label: "Integrations", href: "/account/integrations", icon: LinkIcon },
      { label: "Profile", href: "/account/profile", icon: User },
      { label: "Settings", href: "/account/settings", icon: Settings },
      { label: "Need Help", href: "/account/help", icon: HelpCircle },
    ]
  }
];

export function Sidebar() {
  const [location] = useLocation();
  const logout = useLogout();
  const { data: user } = useGetMe();
  const isAdmin = user?.role === "admin";

  const handleLogout = () => {
    logout.mutate(undefined, {
      onSuccess: () => {
        window.location.href = "/login";
      }
    });
  };

  return (
    <div className="w-64 bg-sidebar border-r border-sidebar-border h-full flex flex-col shrink-0">
      <div className="h-14 flex items-center px-6 border-b border-sidebar-border shrink-0">
        <div className="flex items-center gap-2 text-primary font-bold text-lg tracking-tight">
          <div className="w-6 h-6 rounded bg-primary flex items-center justify-center">
            <span className="text-white text-xs">DL</span>
          </div>
          DLJOS STUDIO
        </div>
      </div>

      <div className="flex-1 overflow-y-auto py-4 custom-scrollbar">
        <div className="px-3 space-y-6">
          {navGroups.map((group, i) => (
            <div key={i} className="space-y-1">
              {group.title && (
                <div className="px-3 text-xs font-semibold text-muted-foreground/70 mb-2 tracking-wider">
                  {group.title}
                </div>
              )}
              {group.items.map((item) => {
                const isActive = location === item.href || location.startsWith(`${item.href}/`);
                return (
                  <Link 
                    key={item.href} 
                    href={item.href}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors",
                      isActive 
                        ? "bg-primary text-primary-foreground" 
                        : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                    )}
                  >
                    <item.icon className="w-4 h-4" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          ))}

          {isAdmin && (
            <div className="space-y-1 pt-4 border-t border-sidebar-border">
              <div className="px-3 text-xs font-semibold text-primary mb-2 tracking-wider">
                ADMIN
              </div>
              <Link 
                href="/admin/dashboard"
                className={cn(
                  "flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors",
                  location.startsWith("/admin")
                    ? "bg-primary text-primary-foreground" 
                    : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                )}
              >
                <ShieldAlert className="w-4 h-4" />
                Admin Panel
              </Link>
            </div>
          )}
        </div>
      </div>

      <div className="p-4 border-t border-sidebar-border shrink-0">
        <button 
          onClick={handleLogout}
          className="flex w-full items-center gap-3 px-3 py-2 rounded-md text-sm font-medium text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Logout
        </button>
      </div>
    </div>
  );
}
