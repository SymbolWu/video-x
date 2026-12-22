import { useState, type FormEvent } from "react";
import { api, ApiError, unwrap, type Schemas } from "@video-x/sdk-ts";
import {
  Alert,
  Button,
  Field,
  GlassSurface,
  Icon,
  Input,
  ShellBrand,
} from "@video-x/glass-ui";
import "@video-x/glass-ui/styles.css";
import "./login.css";

// A LAN origin served over HTTP may expose getRandomValues but not randomUUID.
function newDeviceId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}

function installationId() {
  const saved = localStorage.getItem("video-x-installation");
  if (saved) return saved;
  const id = newDeviceId();
  localStorage.setItem("video-x-installation", id);
  return id;
}

export default function Login({
  client,
  connectionError,
  onLogin,
}: {
  client: "admin" | "viewer";
  connectionError: boolean;
  onLogin: (user: Schemas["Profile"]) => void;
}) {
  const [visible, setVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(
    connectionError ? "暂时无法连接服务器，请稍后重试" : "",
  );
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = new FormData(event.currentTarget);
    setError("");
    setSaving(true);
    setVisible(false);
    try {
      const result = await unwrap(
        api.POST("/api/auth/login", {
          body: {
            username: String(form.get("username")),
            password: String(form.get("password")),
            clientKind: "web",
            deviceName: "Web 浏览器",
            installationId: installationId(),
          },
        }),
      );
      onLogin(result.profile);
    } catch (e) {
      setError(
        e instanceof ApiError
          ? e.message
          : "登录失败，请检查网络和浏览器设置后重试",
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <main className="auth-screen glass-ui-controls">
      <GlassSurface material="dense" className="auth-panel">
        <ShellBrand />
        <h1 id="login-title">
          {client === "admin" ? "登录管理端" : "回到你的片库"}
        </h1>
        <form
          aria-labelledby="login-title"
          onSubmit={submit}
          aria-busy={saving}
        >
          <Field label="账号" htmlFor="login-account">
            <Input
              id="login-account"
              name="username"
              autoComplete="username"
              placeholder="输入账号"
              required
              maxLength={80}
              readOnly={saving}
            />
          </Field>
          <Field label="密码" htmlFor="login-password">
            <div className="auth-password">
              <Input
                id="login-password"
                name="password"
                type={visible ? "text" : "password"}
                autoComplete="current-password"
                placeholder="输入密码"
                required
                maxLength={128}
                readOnly={saving}
              />
              <Button
                variant="ghost"
                aria-label={visible ? "隐藏密码" : "显示密码"}
                aria-controls="login-password"
                disabled={saving}
                icon={<Icon name={visible ? "eyeOff" : "eye"} size={19} />}
                onClick={() => setVisible(!visible)}
              />
            </div>
          </Field>
          {error && <Alert tone="danger">{error}</Alert>}
          <Button type="submit" size="lg" variant="primary" loading={saving}>
            {saving ? "正在登录…" : "登录"}
          </Button>
        </form>
      </GlassSurface>
    </main>
  );
}
