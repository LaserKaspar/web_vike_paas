export type Stream = {
    animal: string;
    url: string;
};

export type ChatHistory = {
    room: string
    chatHistory: ChatMessage[];
};

export type ChatMessage = {
    sender: string;
    date: Date;
    message: string;
};

export type SendMessage = {
    room: string;
    chatMessage: ChatMessage
};

export type PageData = {
    stream: Stream;
    chatHistory: ChatHistory;
}