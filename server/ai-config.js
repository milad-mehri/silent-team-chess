function integer(env, name, fallback, min, max) {
  if (env[name] == null || env[name] === "") return fallback;
  const value = Number(env[name]);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max}.`);
  }
  return value;
}
export function readAIConfig(env = process.env) {
  const mode = env.AI_DEFAULT_MODE || "openai";
  if (!["openai", "demo"].includes(mode))
    throw new Error("AI_DEFAULT_MODE must be openai or demo.");
  return {
    mode,
    apiKey: env.OPENAI_API_KEY?.trim() || "",
    model: env.OPENAI_MODEL?.trim() || "gpt-6-luna",
    effort: env.OPENAI_REASONING_EFFORT?.trim() || "none",
    maxRequests: integer(env, "AI_MAX_REQUESTS_PER_GAME", 2000, 1, 20000),
    concurrency: integer(env, "AI_MAX_CONCURRENT", 16, 1, 32),
    timeoutMs: integer(env, "AI_REQUEST_TIMEOUT_MS", 15000, 1000, 60000),
  };
}
export function publicAIConfig(config) {
  return {
    mode: config.mode,
    model: config.model,
    ready: Boolean(config.apiKey),
    requestLimit: config.maxRequests,
    requests: 0,
    tokens: 0,
    blocked: false,
    error: null,
  };
}
