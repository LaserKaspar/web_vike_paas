import { enhance, type UniversalHandler } from "@universal-middleware/core";
import type { ObservationKind } from "../types/types";
import { createObservation, getObservations } from "./storage.server";
import { pool } from "./db.server";

function isKind(value: unknown): value is ObservationKind {
    return value === "land" || value === "sea";
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

const configuredAppKind = process.env.APP_KIND;
if (
    configuredAppKind &&
    configuredAppKind !== "all" &&
    configuredAppKind !== "land" &&
    configuredAppKind !== "sea"
) {
    throw new Error(`Unsupported APP_KIND "${configuredAppKind}"; use all, land, or sea`);
}

const fixedKind: ObservationKind | undefined =
    configuredAppKind === "land" || configuredAppKind === "sea" ? configuredAppKind : undefined;

function jsonResponse(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json; charset=utf-8" },
    });
}

export const healthHandler: UniversalHandler<Universal.Context & object> = enhance(
    async () => {
        await pool.query("SELECT 1");
        return jsonResponse({ status: "ok" });
    },
    { name: "nerds:health", path: "/health", method: "GET" },
);

export const getObservationsHandler: UniversalHandler<Universal.Context & object> = enhance(
    async (request) => {
        const url = new URL(request.url);
        const requestedKind = url.searchParams.get("kind");

        if (requestedKind !== null && !isKind(requestedKind)) {
            return jsonResponse({ error: "kind must be land or sea" }, 400);
        }
        if (fixedKind && requestedKind && requestedKind !== fixedKind) {
            return jsonResponse({ error: `This service only records ${fixedKind} observations` }, 400);
        }

        const kind = fixedKind ?? (requestedKind === null ? undefined : requestedKind);
        const observations = await getObservations(kind);
        return jsonResponse({ observations });
    },
    { name: "nerds:list-observations", path: "/api/observations", method: "GET" },
);

export const createObservationHandler: UniversalHandler<Universal.Context & object> = enhance(
    async (request) => {
        let body: unknown;
        try {
            body = await request.json();
        } catch {
            return jsonResponse({ error: "Request body must be valid JSON" }, 400);
        }

        if (!isRecord(body)) {
            return jsonResponse({ error: "Observation details are required" }, 400);
        }

        const input = body;
        const animal = typeof input.animal === "string" ? input.animal.trim() : "";
        const streamUrl = typeof input.streamUrl === "string" ? input.streamUrl.trim() : "";
        const observedAt = typeof input.observedAt === "string" ? input.observedAt : "";
        const timestamp = new Date(observedAt);
        let parsedStreamUrl: URL;

        try {
            parsedStreamUrl = new URL(streamUrl);
        } catch {
            return jsonResponse({ error: "Enter a valid stream URL" }, 400);
        }

        if (!isKind(input.kind)) {
            return jsonResponse({ error: "kind must be land or sea" }, 400);
        }
        if (fixedKind && input.kind !== fixedKind) {
            return jsonResponse({ error: `This service only records ${fixedKind} observations` }, 400);
        }
        if (!animal || animal.length > 100) {
            return jsonResponse({ error: "Animal name must contain 1 to 100 characters" }, 400);
        }
        if (streamUrl.length > 2048) {
            return jsonResponse({ error: "Stream URL must be at most 2048 characters" }, 400);
        }
        if (!["http:", "https:"].includes(parsedStreamUrl.protocol)) {
            return jsonResponse({ error: "Stream URL must use HTTP or HTTPS" }, 400);
        }
        if (!observedAt || Number.isNaN(timestamp.getTime())) {
            return jsonResponse({ error: "Enter a valid observation date and time" }, 400);
        }

        const observation = await createObservation({
            kind: input.kind,
            animal,
            streamUrl: parsedStreamUrl.toString(),
            observedAt: timestamp.toISOString(),
        });
        return jsonResponse({ observation }, 201);
    },
    { name: "nerds:create-observation", path: "/api/observations", method: "POST" },
);
