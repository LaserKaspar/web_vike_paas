// https://vike.dev/data

import type { PageContextServer } from "vike/types";
import { useConfig } from "vike-react/useConfig";
import type { ChatMessage, PageData } from "../../types/types";
import { render } from 'vike/abort';
import { animalStore } from "../../server/storage";

export type Data = Awaited<ReturnType<typeof data>>;

export async function data(pageContext: PageContextServer): Promise<PageData> {
    // This runs on server but on a different process than the api
    
    // https://vike.dev/useConfig
    const config = useConfig();
    const animal = pageContext.routeParams.animal;

    if (!animalStore.includes(animal)) {
        throw render(404, `Animal "${animal}" not found`);
    }

    const base = process.env.INTERNAL_BASE_URL ?? 'http://localhost:3000';
    const res = await fetch(`${base}/api/message/list?room=${encodeURIComponent(animal)}`);

    if (!res.ok) {
        throw render(500, `Failed to load chat history for "${animal}"`);
    }

    const { chatHistory } = (await res.json()) as { chatHistory: ChatMessage[] };

    config({ title: animal });

    return {
        stream: { animal, url: 'https://example.com' },
        chatHistory: { room: animal, chatHistory },
    }
}