// server.ts (or wherever this file lives)
import { sendMessageHandler } from "./server/send-message-handler";
import { getMessagesHandler } from "./server/get-messages-handler";
import vike, { toFetchHandler } from "@vikejs/express";
import express from "express";
import type { Server } from "vike/types";
import { initDb, shutdownDb } from "./server/db.server";

const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

let initPromise: Promise<void> | null = null;

function ensureDb(): Promise<void> {
    if (!initPromise) {
        initPromise = initDb().catch((err) => {
            // don't cache the failure — allow retry on the next request
            initPromise = null;
            throw err;
        });
    }
    return initPromise;
}

function getHandler() {
    const app = express();
    app.use((req, _res, next) => {
        console.log("[req]", req.method, req.url);
        next();
    });
    console.log("[server] handlers", typeof sendMessageHandler, typeof getMessagesHandler);
    vike(app, [sendMessageHandler, getMessagesHandler]);

    // Silently 404 requests that look like static assets
    // (source maps, favicons, robots.txt, images, etc.).
    // These are typically requested by browser extensions or crawlers,
    // not by real users — don't waste a Vike render on them.
    app.use((req, res, next) => {
        if (/\.[a-zA-Z0-9]+$/.test(req.path)) {
            return res.status(404).end();
        }
        next();
    })

    const inner = toFetchHandler(app);

    return async function fetch(request: Request): Promise<Response> {
        try {
            await ensureDb();
        } catch (err) {
            console.error("[db] init failed", err);
            return new Response("Service unavailable", { status: 503 });
        }
        return inner(request);
    };
}

export default {
    fetch: getHandler(),
    prod: { port },
} as Server;