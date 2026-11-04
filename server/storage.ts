import { ChatMessage, SendMessage } from "../types/types";

export const animalStore: string[] = ["cat", "dog"];


const messageStore = new Map<string, ChatMessage[]>();

// TODO: Put postgres or something here

export function getMessages(room: string) {
    return messageStore.get(room) ?? []
}

export function sendMessage(message: SendMessage) {
    const chatHistory = messageStore.get(message.room);

    if (!chatHistory)
        messageStore.set(message.room, [message.chatMessage])
    else
        chatHistory.push(message.chatMessage);
}