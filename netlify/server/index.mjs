// Netlify Server hosts the same Socket.IO game server used in local development.
process.env.NODE_ENV = "production";
await import("../../server/index.js");
