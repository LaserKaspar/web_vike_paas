// pages/@animal/+data.ts
import type { PageContextServer } from "vike/types";
import { useConfig } from "vike-react/useConfig";
import type { PageData } from "../../types/types";
import { render } from "vike/abort";
import { getMessages } from "../../server/storage.server";
import { animalStore } from "../../types/constants";

export type Data = Awaited<ReturnType<typeof data>>;

export async function data(pageContext: PageContextServer): Promise<PageData> {
    const config = useConfig();
    const animal = pageContext.routeParams.animal;

    if (!animalStore.includes(animal)) {
        throw render(404, `Animal "${animal}" not found`);
    }

    const chatHistory = await getMessages(animal);

    config({ title: animal });

    return {
        stream: { animal, url: "https://example.com" },
        chatHistory: { room: animal, chatHistory },
    };
}