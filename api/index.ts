import ws from "ws";
import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "../server/routes";

// Polyfill WebSocket for Neon serverless PostgreSQL
if (!globalThis.WebSocket) {
  (globalThis as any).WebSocket = ws;
}

const app = express();

declare module 'http' {
  interface IncomingMessage {
    rawBody: unknown
  }
}

app.use(express.json({
  verify: (req, _res, buf) => {
    req.rawBody = buf;
  }
}));
app.use(express.urlencoded({ extended: false }));

// Initialize routes
let initialized = false;
let initPromise: Promise<void> | null = null;

async function initializeApp() {
  if (initialized) return;
  if (initPromise) return initPromise;
  
  initPromise = (async () => {
    await registerRoutes(app);
    
    app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
      const status = err.status || err.statusCode || 500;
      const message = err.message || "Internal Server Error";
      res.status(status).json({ message });
    });
    
    initialized = true;
  })();
  
  return initPromise;
}

// Vercel serverless handler
export default async function handler(req: Request, res: Response) {
  await initializeApp();
  return app(req, res);
}

