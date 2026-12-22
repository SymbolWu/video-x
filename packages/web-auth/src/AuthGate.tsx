import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import "./gate.css";

const Login = lazy(() => import("./Login"));

export function AuthGate({
  client,
  children,
}: {
  client: "admin" | "viewer";
  children: (
    profile: Schemas["Profile"],
    logout: () => Promise<void>,
  ) => ReactNode;
}) {
  const [profile, setProfile] = useState<Schemas["Profile"] | null>();
  const [connectionError, setConnectionError] = useState(false);

  useEffect(() => {
    let active = true;
    async function checkSession() {
      try {
        const { data, response } = await api.GET("/api/auth/me");
        if (!active) return;
        setConnectionError(!data && response.status !== 401);
        setProfile(data ?? null);
      } catch {
        if (!active) return;
        setConnectionError(true);
        setProfile(null);
      }
    }
    void checkSession();
    return () => {
      active = false;
    };
  }, []);

  if (profile)
    return children(profile, async () => {
      await unwrap(api.POST("/api/auth/logout"));
      setProfile(null);
    });
  const pending = (
    <main className="auth-pending" role="status">
      正在连接片库…
    </main>
  );
  if (profile === undefined) return pending;
  return (
    <Suspense fallback={pending}>
      <Login
        client={client}
        connectionError={connectionError}
        onLogin={(user) => {
          setConnectionError(false);
          setProfile(user);
        }}
      />
    </Suspense>
  );
}
