import { ChatMessage, SendMessage } from "../types/types";
import { pool } from "./db.server";
console.log("[storage] sendMessage type", typeof sendMessage);

// const messageStore = new Map<string, ChatMessage[]>();

// export function getMessages(room: string) {
//     return messageStore.get(room) ?? []
// }

// export function sendMessage(message: SendMessage) {
//     const chatHistory = messageStore.get(message.room);

//     if (!chatHistory)
//         messageStore.set(message.room, [message.chatMessage])
//     else
//         chatHistory.push(message.chatMessage);
// }

export async function getMessages(room: string): Promise<ChatMessage[]> {
    try {
        const { rows } = await pool.query<ChatMessage>(
            `SELECT sender, date, message
               FROM messages
              WHERE room = $1
              ORDER BY date ASC, id ASC`,
            [room],
        );
        console.log(`[db] getMessages room=${room} rows=${rows.length}`, rows);
        return rows;
    } catch (err) {
        console.error(`[db] getMessages room=${room} failed`, err);
        throw err;
    }
}

export async function sendMessage(msg: SendMessage): Promise<void> {
    console.log(`[db] sendMessage`);

    const { sender, date, message } = msg.chatMessage;
    try {
        const { rowCount } = await pool.query(
            `INSERT INTO messages (room, sender, date, message)
             VALUES ($1, $2, $3, $4)`,
            [msg.room, sender, date, message],
        );
        console.log(`[db] sendMessage room=${msg.room} rowCount=${rowCount}`);
    } catch (err) {
        console.error(`[db] sendMessage room=${msg.room} failed`, err);
        throw err;
    }
}