import { enhance, type UniversalHandler } from "@universal-middleware/core";
import type { ChatMessage, SendMessage } from "../types/types";
import { sendMessage } from "./storage";

// Note: You can directly define a server middleware instead of defining a Universal Middleware. (You can remove @universal-middleware/* — Vike's scaffolder uses it only to simplify its internal logic, see https://github.com/vikejs/vike/discussions/3116)
export const sendMessageHandler: UniversalHandler<Universal.Context & object> = enhance(
    async (request, _context, _runtime) => {
        // In a real case, user-provided data should ALWAYS be validated with tools like zod
        const message = (await request.json()) as SendMessage;

        console.log("Received new message", message);

        sendMessage(message);

        return new Response(JSON.stringify({ status: "OK" }), {
            status: 200,
            headers: {
                "content-type": "application/json",
            },
        });
    },
    { name: "my-app:send-message-handler", path: `/api/message/send`, method: ["GET", "POST"], immutable: false },
);
