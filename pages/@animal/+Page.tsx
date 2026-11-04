import { useData } from "vike-react/useData";
import type { Data } from "./+data.server";
import { ChatInterface } from "./ChatInterface";

export default function Page() {
    const pageData = useData<Data>();
    return (
        <>
            <h1>{pageData.stream.animal}</h1>
            Stream: {pageData.stream.url}
            <br />
            Chat:
            <ChatInterface key={pageData.stream.animal} />
        </>
    );
}
