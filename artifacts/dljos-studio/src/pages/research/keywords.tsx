import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useGetKeywords, getGetKeywordsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const competitionColor: Record<string, string> = {
  low: "bg-green-500/20 text-green-400",
  medium: "bg-amber-500/20 text-amber-400",
  high: "bg-red-500/20 text-red-400",
};

export default function ResearchKeywords() {
  const [query, setQuery] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const { data: keywords, isLoading } = useGetKeywords(
    { query: activeQuery },
    { query: { enabled: !!activeQuery, queryKey: getGetKeywordsQueryKey({ query: activeQuery }) } }
  );

  const handleSearch = () => {
    if (query.trim()) setActiveQuery(query.trim());
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-white">Keyword Research</h1>
        <p className="text-muted-foreground text-sm">Search volumes, competition levels, and related keywords</p>
      </div>

      <Card className="bg-[#141414] border-[#2a2a2a]">
        <CardContent className="p-4">
          <div className="flex gap-3">
            <Input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Enter a keyword or topic (e.g. youtube growth)"
              className="bg-[#0a0a0a] border-[#2a2a2a] text-white flex-1"
              onKeyDown={e => e.key === "Enter" && handleSearch()}
              data-testid="input-keyword-search"
            />
            <Button onClick={handleSearch} className="bg-primary hover:bg-primary/90 shrink-0" data-testid="button-keyword-search">
              <Search className="w-4 h-4 mr-2" />Search
            </Button>
          </div>
        </CardContent>
      </Card>

      {isLoading && <div className="space-y-2">{[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-16 w-full" />)}</div>}

      {keywords && keywords.length > 0 && (
        <Card className="bg-[#141414] border-[#2a2a2a]">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Results for "{activeQuery}"</CardTitle></CardHeader>
          <CardContent className="p-0">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-muted-foreground border-b border-[#2a2a2a] bg-[#0a0a0a]">
                  <th className="text-left px-4 py-2.5 font-medium">Keyword</th>
                  <th className="text-right px-4 py-2.5 font-medium">Monthly Searches</th>
                  <th className="text-center px-4 py-2.5 font-medium">Competition</th>
                  <th className="text-left px-4 py-2.5 font-medium">Related</th>
                </tr>
              </thead>
              <tbody>
                {keywords.map((kw, i) => (
                  <tr key={i} className="border-b border-[#1a1a1a] hover:bg-[#1a1a1a]">
                    <td className="px-4 py-3 text-white font-medium">{kw.keyword}</td>
                    <td className="px-4 py-3 text-right text-white">{kw.searchVolume?.toLocaleString()}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={cn("px-2 py-0.5 rounded-full font-medium", competitionColor[kw.competition])}>
                        {kw.competition}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      <div className="flex gap-1.5 flex-wrap">
                        {kw.relatedKeywords?.slice(0, 3).map((rel: string) => (
                          <button key={rel} onClick={() => { setQuery(rel); setActiveQuery(rel); }}
                            className="bg-[#2a2a2a] hover:bg-primary/20 hover:text-primary px-1.5 py-0.5 rounded text-xs transition-colors">
                            {rel}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {!activeQuery && (
        <Card className="bg-[#141414] border-[#2a2a2a]">
          <CardContent className="p-10 text-center">
            <Search className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-white font-medium mb-1">Search for keywords</p>
            <p className="text-muted-foreground text-sm">Enter a keyword above to see search volumes, competition, and related terms.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
