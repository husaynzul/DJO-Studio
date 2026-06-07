import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLocation, useSearch } from "wouter";
import { useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { useEffect, useState } from "react";
import { AlertCircle, AlertTriangle, Check, Copy, ExternalLink, Loader2, ChevronDown, ChevronUp } from "lucide-react";

const REDIRECT_URI = `${window.location.origin}/api/auth/google/callback`;

export default function Login() {
  const [_, setLocation] = useLocation();
  const search = useSearch();
  const params = new URLSearchParams(search);
  const errorParam = params.get("error");
  const { data: user, isLoading } = useGetMe({ query: { retry: false, queryKey: getGetMeQueryKey() } });
  const [copied, setCopied] = useState(false);
  const [showGuide, setShowGuide] = useState(!!errorParam);

  useEffect(() => {
    if (user && !isLoading) setLocation("/dashboard");
  }, [user, isLoading, setLocation]);

  const handleGoogleLogin = () => { window.location.href = "/api/auth/google"; };

  const copyUri = () => {
    navigator.clipboard.writeText(REDIRECT_URI);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const errorMessages: Record<string, string> = {
    oauth_denied: "You denied access. Please try again and click Allow on the Google consent screen.",
    missing_params: "Invalid OAuth response. Please try again.",
    invalid_state: "Security check failed. Please try signing in again.",
  };
  const rawError = errorParam ? decodeURIComponent(errorParam) : null;
  const isKnownError = rawError && errorMessages[rawError];
  // Hide raw SQL/server errors — show a generic message instead
  const isTechnicalError = rawError && (rawError.includes("query") || rawError.includes("Failed") || rawError.includes("Error:") || rawError.length > 120);
  const errorMessage = rawError
    ? (isKnownError ? errorMessages[rawError] : isTechnicalError ? "Sign-in failed due to a server error. Please try again — your data is safe." : `Sign-in error: ${rawError}`)
    : null;

  return (
    <div className="min-h-screen bg-[#0a0a0a] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        {/* Logo */}
        <div className="flex flex-col items-center space-y-3 text-center mb-2">
          <div className="w-14 h-14 rounded-lg bg-primary flex items-center justify-center">
            <span className="text-white text-2xl font-bold">DL</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white">DLJOS Studio</h1>
          <p className="text-muted-foreground text-sm">The AI Operating System for YouTube Creators</p>
        </div>

        {/* Login card */}
        <Card className="border-[#2a2a2a] bg-[#141414]">
          <CardHeader>
            <CardTitle className="text-white">Sign in</CardTitle>
            <CardDescription>Connect your Google account to access your YouTube analytics</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {errorMessage && (
              <div className="flex items-start gap-3 rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <Button
              className="w-full bg-white text-black hover:bg-gray-100 flex items-center gap-3 h-12 text-[15px] font-medium"
              onClick={handleGoogleLogin}
              data-testid="button-google-login"
            >
              <svg viewBox="0 0 24 24" width="20" height="20" xmlns="http://www.w3.org/2000/svg">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
              Continue with Google
            </Button>

            <p className="text-center text-xs text-muted-foreground px-2">
              Grants read-only access to your YouTube channel data and analytics.
            </p>
          </CardContent>
        </Card>

        {/* Setup guide — collapsible */}
        <div className="rounded-xl border border-[#2a2a2a] bg-[#141414] overflow-hidden">
          <button
            onClick={() => setShowGuide(!showGuide)}
            className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-[#1a1a1a] transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="text-sm font-medium text-white">Seeing a "400 error" from Google?</span>
            </div>
            {showGuide
              ? <ChevronUp className="w-4 h-4 text-muted-foreground shrink-0" />
              : <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />}
          </button>

          {showGuide && (
            <div className="px-4 pb-4 space-y-4 border-t border-[#2a2a2a]">
              <p className="text-xs text-muted-foreground pt-3">
                This is a one-time setup. You need to register this app's callback URL in your Google Cloud Console:
              </p>

              <ol className="space-y-3">
                {/* Step 1 */}
                <li className="flex gap-3">
                  <span className="w-5 h-5 rounded-full bg-primary/20 border border-primary/40 text-primary text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">1</span>
                  <div>
                    <p className="text-xs text-white font-medium">Open Google Cloud Console → Credentials</p>
                    <a
                      href="https://console.cloud.google.com/apis/credentials"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-primary hover:underline mt-0.5"
                    >
                      console.cloud.google.com/apis/credentials
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </li>

                {/* Step 2 */}
                <li className="flex gap-3">
                  <span className="w-5 h-5 rounded-full bg-primary/20 border border-primary/40 text-primary text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">2</span>
                  <div>
                    <p className="text-xs text-white font-medium">Click your OAuth 2.0 Client ID</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Find the client matching your <code className="bg-[#0a0a0a] px-1 rounded text-[11px]">GOOGLE_CLIENT_ID</code>
                    </p>
                  </div>
                </li>

                {/* Step 3 */}
                <li className="flex gap-3">
                  <span className="w-5 h-5 rounded-full bg-primary/20 border border-primary/40 text-primary text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">3</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-white font-medium mb-1">Add this URI under "Authorized redirect URIs"</p>
                    <div className="flex items-center gap-2 bg-[#0a0a0a] rounded border border-[#2a2a2a] px-2 py-1.5">
                      <code className="text-[11px] text-amber-300 flex-1 break-all font-mono">{REDIRECT_URI}</code>
                      <button
                        onClick={copyUri}
                        className="shrink-0 text-muted-foreground hover:text-white transition-colors ml-1"
                        title="Copy"
                      >
                        {copied ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </li>

                {/* Step 4 */}
                <li className="flex gap-3">
                  <span className="w-5 h-5 rounded-full bg-primary/20 border border-primary/40 text-primary text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">4</span>
                  <div>
                    <p className="text-xs text-white font-medium">Click Save and wait ~30 seconds</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Then click "Continue with Google" above — no more errors.</p>
                  </div>
                </li>
              </ol>

              {/* Also note about APIs */}
              <div className="rounded-lg bg-[#0a0a0a] border border-[#2a2a2a] px-3 py-2.5 space-y-1">
                <p className="text-xs font-semibold text-white">Also make sure these APIs are enabled:</p>
                <ul className="space-y-0.5">
                  {["YouTube Data API v3", "YouTube Analytics API"].map(api => (
                    <li key={api} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <span className="w-1 h-1 rounded-full bg-green-500 shrink-0" />
                      {api}
                    </li>
                  ))}
                </ul>
                <a
                  href="https://console.cloud.google.com/apis/library"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-primary hover:underline mt-1"
                >
                  Open API Library
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
