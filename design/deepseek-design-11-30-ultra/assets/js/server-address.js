export function parseServerAddress(value) {
  let address;
  try {
    address = new URL(value.trim());
  } catch {
    throw new Error("请填写有效的服务器地址。");
  }
  const debugHost = ["localhost", "127.0.0.1", "10.0.2.2"].includes(address.hostname);
  if (address.protocol !== "https:" && !(address.protocol === "http:" && debugHost)) {
    throw new Error("请使用 HTTPS 地址。开发包可使用本机调试用的 HTTP 地址。");
  }
  if (address.href !== address.origin + "/") {
    throw new Error("请填写服务器根地址，例如 https://media.example.com。");
  }
  return address;
}
