import { useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Search, ChevronDown, Hash } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export function TopBar() {
  const { data: user } = useGetMe({ query: { queryKey: getGetMeQueryKey(), retry: false } });
  const name = user?.youtubeChannelName || user?.name || "Creator";

  return (
    <header className="h-14 border-b border-[#1a1a1a] bg-[#0d0d0d] flex items-center justify-between px-4 shrink-0 gap-3">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <div className="relative flex-1 max-w-lg">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#444]" />
          <input
            type="search"
            placeholder="Search your channel, videos, analytics..."
            className="w-full h-9 pl-9 pr-3 text-xs bg-[#141414] border border-[#222] rounded-lg text-white placeholder:text-[#444] focus:outline-none focus:border-[#333] transition-colors"
          />
        </div>
        <button className="flex items-center gap-1.5 px-3 h-9 bg-[#141414] border border-[#222] rounded-lg text-xs text-[#666] hover:text-white hover:border-[#333] transition-all shrink-0">
          <Hash className="w-3 h-3" />
          Set &amp;
        </button>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <Avatar className="w-8 h-8 border border-[#222]">
          <AvatarImage src={user?.youtubeChannelThumbnail || user?.avatarUrl || ""} />
          <AvatarFallback className="bg-red-600/20 text-red-400 text-xs font-bold">
            {name.charAt(0).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <div className="hidden sm:block text-right">
          <p className="text-xs font-semibold text-white leading-tight">{name}</p>
          <p className="text-[10px] text-[#555] leading-tight">{user?.email?.split("@")[0] ?? "Intelligence"}</p>
        </div>
        <ChevronDown className="w-3.5 h-3.5 text-[#444]" />
      </div>
    </header>
  );
}
