export function serviceUrl(name: keyof ServiceUrls): string {
  const env = process.env[`SERVICE_${name}_URL`];
  if (env) return env.replace(/\/$/, "");
  const defaults: ServiceUrls = {
    USER: "http://127.0.0.1:3001",
    PROFILE: "http://127.0.0.1:3002",
    AVAILABILITY: "http://127.0.0.1:3003",
    MATCHING: "http://127.0.0.1:3004",
    SESSION: "http://127.0.0.1:3005",
    NOTIFICATION: "http://127.0.0.1:3006",
    MESSAGING: "http://127.0.0.1:3007",
  };
  return defaults[name];
}

type ServiceUrls = {
  USER: string;
  PROFILE: string;
  AVAILABILITY: string;
  MATCHING: string;
  SESSION: string;
  NOTIFICATION: string;
  MESSAGING: string;
};
