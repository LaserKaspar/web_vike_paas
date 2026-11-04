import type { Data } from "./+data.server";
import { useState } from "react";
import { useData } from "vike-react/useData";
import { ChatMessage, SendMessage } from "../../types/types";

export function ChatInterface() {
    const pageData = useData<Data>();
    const [chatHistory, setChatHistory] = useState(pageData.chatHistory.chatHistory);
    const [newMessage, sendNewMessage] = useState("");
    return (
        <>
            <ul>
                {chatHistory.map((chatMessage, index) => (
                    <li key={index}>{new Date(chatMessage.date).toISOString()} - {chatMessage.sender}: {chatMessage.message}</li>
                ))}
            </ul>
            <div>
                <form method="POST"
                    action="/api/message/send"
                    onSubmit={async (ev) => {
                        ev.preventDefault();

                        const chatMessage: ChatMessage = { message: newMessage, date: new Date(), sender: "me" };
                        setChatHistory((prev) => [...prev, chatMessage]);
                        sendNewMessage("");
                        const response = await fetch("/api/message/send", {
                            method: "POST",
                            body: JSON.stringify({ chatMessage: chatMessage, room: pageData.chatHistory.room } as SendMessage),
                            headers: {
                                "Content-Type": "application/json",
                            },
                        });
                        await response.blob();
                    }}
                >
                    <input
                        type="text"
                        aria-label="New message"
                        onChange={(ev) => sendNewMessage(ev.target.value)}
                        value={newMessage}
                        className={
                            "bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 w-full sm:w-auto p-2 mr-1 mb-1"
                        }
                    />
                    <button
                        type="submit"
                        className={
                            "text-white bg-blue-700 hover:bg-blue-800 focus:ring-2 focus:outline-hidden focus:ring-blue-300 font-medium rounded-lg text-sm w-full sm:w-auto p-2"
                        }
                    >
                        Send message
                    </button>
                </form>
            </div>
        </>
    );
}
