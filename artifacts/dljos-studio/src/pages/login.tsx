import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocation } from "wouter";
import { useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { useState, useEffect } from "react";
import { Loader2 } from "lucide-react";

export default function Login() {
  const [_, setLocation] = useLocation();
  const { data: user, isLoading } = useGetMe({ query: { retry: false, queryKey: getGetMeQueryKey() } });
  const [loggingIn, setLoggingIn] = useState(false);

  useEffect(() => {
    if (user && !isLoading) {
      setLocation("/dashboard");
    }
  }, [user, isLoading, setLocation]);

  const handleGoogleLogin = () => {
    window.location.href = "/api/auth/google";
  };

  const handleDevLogin = async () => {
    setLoggingIn(true);
    try {
      const res = await fetch("/api/auth/dev-login", { method: "POST", credentials: "include" });
      if (res.ok) {
        setLocation("/dashboard");
      }
    } finally {
      setLoggingIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-8">
        <div className="flex flex-col items-center space-y-3 text-center">
          <div className="w-14 h-14 rounded-lg bg-primary flex items-center justify-center mb-1">
            <span className="text-white text-2xl font-bold">DL</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white">DLJOS Studio</h1>
          <p className="text-muted-foreground text-sm">The AI Operating System for YouTube Creators</p>
        </div>

        <Card className="border-[#2a2a2a] bg-[#141414]">
          <CardHeader>
            <CardTitle className="text-white">Welcome back</CardTitle>
            <CardDescription>Sign in to your creator account</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button
              className="w-full bg-white text-black hover:bg-gray-100 flex items-center gap-3 h-11"
              onClick={handleGoogleLogin}
              data-testid="button-google-login"
            >
              <svg viewBox="0 0 24 24" width="18" height="18" xmlns="http://www.w3.org/2000/svg">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
              Continue with Google
            </Button>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-[#2a2a2a]" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-[#141414] px-2 text-muted-foreground">Or continue with email</span>
              </div>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" placeholder="creator@example.com" className="bg-[#1e1e1e] border-[#2a2a2a]" />
              </div>
              <Button className="w-full" variant="secondary" data-testid="button-send-otp">
                Send OTP
              </Button>
            </div>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-[#2a2a2a]" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-[#141414] px-2 text-muted-foreground">Demo</span>
              </div>
            </div>

            <Button
              className="w-full bg-primary/20 text-primary border border-primary/30 hover:bg-primary/30 h-10"
              onClick={handleDevLogin}
              disabled={loggingIn}
              data-testid="button-dev-login"
            >
              {loggingIn ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Enter as Demo Creator (Admin)
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
