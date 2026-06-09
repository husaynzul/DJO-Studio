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
  ShieldAlert, Grid3X3
} from "lucide-react";

type NavItem = { label: string; href: string; icon: React.ElementType };
type NavGroup = { title?: string; items: NavItem[] };

const navGroups: NavGroup[] = [
  {
    items: [{ label: "Dashboard", href: "/dashboard", icon: LayoutDashboard }]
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
    logout.mutate(undefined, { onSuccess: () => { window.location.href = "/login"; } });
  };

  return (
    <div className="w-56 bg-[#0d0d0d] border-r border-[#1a1a1a] h-full flex flex-col shrink-0">
      <div className="h-14 flex items-center px-4 border-b border-[#1a1a1a] shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-red-600 flex items-center justify-center shrink-0">
            <Grid3X3 className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <p className="text-white font-bold text-sm leading-tight">Creator OS</p>
            <p className="text-[#555] text-[10px] leading-tight">Intelligence Studio</p>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto py-3 custom-scrollbar">
        <div className="px-2 space-y-4">
          {navGroups.map((group, i) => (
            <div key={i} className="space-y-0.5">
              {group.title && (
                <div className="px-3 text-[10px] font-semibold text-[#444] mb-1.5 tracking-widest uppercase">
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
                      "flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all",
                      isActive
                        ? "bg-red-600 text-white"
                        : "text-[#888] hover:bg-[#1a1a1a] hover:text-white"
                    )}
                  >
                    <item.icon className="w-3.5 h-3.5 shrink-0" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          ))}

          {isAdmin && (
            <div className="space-y-0.5 pt-3 border-t border-[#1a1a1a]">
              <div className="px-3 text-[10px] font-semibold text-red-500 mb-1.5 tracking-widest uppercase">
                ADMIN
              </div>
              <Link
                href="/admin/dashboard"
                className={cn(
                  "flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all",
                  location.startsWith("/admin")
                    ? "bg-red-600 text-white"
                    : "text-[#888] hover:bg-[#1a1a1a] hover:text-white"
                )}
              >
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                Admin Panel
              </Link>
            </div>
          )}
        </div>
      </div>

      <div className="p-3 border-t border-[#1a1a1a] shrink-0">
        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-[#666] hover:bg-[#1a1a1a] hover:text-white transition-all"
        >
          <LogOut className="w-3.5 h-3.5" />
          Logout
        </button>
      </div>
    </div>
  );
}
