import { enhance, type UniversalHandler } from "@universal-middleware/core";
import type { ChatMessage, SendMessage } from "../types/types";
import { getMessages } from "./storage.server";

// Note: You can directly define a server middleware instead of defining a Universal Middleware. (You can remove @universal-middleware/* — Vike's scaffolder uses it only to simplify its internal logic, see https://github.com/vikejs/vike/discussions/3116)
export const getMessagesHandler: UniversalHandler<Universal.Context & object> = enhance(
    async (request, _context, _runtime) => {
        const url = new URL(request.url);
        const room = url.searchParams.get('room');

        if (!room) {
            return new Response(JSON.stringify({ error: 'room required' }), {
                status: 400,
                headers: { 'content-type': 'application/json' },
            });
        }

        const chatHistory = await getMessages(room);

        return new Response(JSON.stringify({ chatHistory }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
        });
    },
    { name: "my-app:get-message-handler", path: `/api/message/list`, method: "GET" },
);