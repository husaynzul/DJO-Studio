import { AlertTriangle, CheckCircle2, ExternalLink, Youtube, Copy, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { cn } from "@/lib/utils";

const REDIRECT_URI = `${window.location.origin}/api/auth/google/callback`;
const GOOGLE_CONSOLE_URL = "https://console.cloud.google.com/apis/credentials";

type Step = {
  label: string;
  detail: string;
  action?: { text: string; href: string };
};

const SETUP_STEPS: Step[] = [
  {
    label: "Open Google Cloud Console → Credentials",
    detail: "Go to your Google Cloud project that owns this OAuth app.",
    action: { text: "Open Console", href: GOOGLE_CONSOLE_URL },
  },
  {
    label: "Click your OAuth 2.0 Client ID",
    detail: "Find the client whose ID matches your GOOGLE_CLIENT_ID env var.",
  },
  {
    label: `Add this exact URI under "Authorized redirect URIs"`,
    detail: REDIRECT_URI,
  },
  {
    label: "Save and wait ~30 seconds",
    detail: "Google can take a moment to propagate the change.",
  },
];

export function YouTubeSetupBanner({ channelId }: { channelId?: string | null }) {
  const [copied, setCopied] = useState(false);
  const [showSteps, setShowSteps] = useState(false);

  if (channelId) return null;

  const handleConnect = () => {
    window.location.href = "/api/auth/google";
  };

  const copyUri = () => {
    navigator.clipboard.writeText(REDIRECT_URI);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 space-y-3">
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-lg bg-amber-500/10 shrink-0 mt-0.5">
          <Youtube className="w-4 h-4 text-amber-400" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-white">YouTube channel not connected</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Connect your channel to see real subscribers, views, revenue, and analytics — no mock data.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            size="sm"
            className="bg-white text-black hover:bg-gray-100 h-8 px-3 text-xs font-medium flex items-center gap-1.5"
            onClick={handleConnect}
          >
            <svg viewBox="0 0 24 24" width="12" height="12" xmlns="http://www.w3.org/2000/svg">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
            </svg>
            Connect YouTube
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-8 px-2 text-xs text-muted-foreground hover:text-white"
            onClick={() => setShowSteps(!showSteps)}
          >
            {showSteps ? "Hide setup" : "Seeing errors?"}
          </Button>
        </div>
      </div>

      {showSteps && (
        <div className="border-t border-amber-500/20 pt-3 space-y-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <p className="text-xs font-semibold text-amber-300">
              Getting a "400 – malformed" or "redirect_uri_mismatch" error from Google?
            </p>
          </div>
          <p className="text-xs text-muted-foreground pl-5">
            This means your Google Cloud OAuth app doesn't have this app's callback URL registered. Follow these steps once:
          </p>
          <ol className="space-y-2.5 pl-5">
            {SETUP_STEPS.map((step, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span className="w-4 h-4 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  {i + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-white font-medium">{step.label}</p>
                  {i === 2 ? (
                    <div className="flex items-center gap-2 mt-1 bg-[#0a0a0a] rounded border border-[#2a2a2a] px-2 py-1.5">
                      <code className="text-xs text-amber-300 flex-1 truncate font-mono">{REDIRECT_URI}</code>
                      <button
                        onClick={copyUri}
                        className="shrink-0 text-muted-foreground hover:text-white transition-colors"
                        title="Copy URI"
                      >
                        {copied ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  ) : (
                    <p className={cn("text-xs mt-0.5", i === 2 ? "font-mono text-amber-300" : "text-muted-foreground")}>
                      {step.detail}
                    </p>
                  )}
                  {step.action && (
                    <a
                      href={step.action.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-primary hover:underline mt-1"
                    >
                      {step.action.text}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ol>
          <div className="pl-5 flex items-start gap-2 pt-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-green-400 shrink-0 mt-0.5" />
            <p className="text-xs text-muted-foreground">
              After saving in Google Console, click <strong className="text-white">Connect YouTube</strong> above — you'll reach the consent screen without errors.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
