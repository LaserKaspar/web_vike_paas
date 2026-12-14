import { useEffect, useState, type FormEvent } from "react";
import {
    Alert,
    Button,
    Group,
    Select,
    Stack,
    Table,
    Text,
    TextInput,
    Title,
} from "@mantine/core";
import type { CreateObservation, Observation, ObservationKind } from "../types/types";
import { getTaskPrefix } from "./task-paths";

type ObservationAppProps = {
    fixedKind?: ObservationKind;
};

function currentLocalDateTime(): string {
    const now = new Date();
    const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
    return localDate.toISOString().slice(0, 16);
}

function displayDate(value: string): string {
    return new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
    }).format(new Date(value));
}

function observationsApiPath(fixedKind?: ObservationKind): string {
    const taskPrefix = getTaskPrefix(window.location.pathname);
    if (!fixedKind) return `${taskPrefix}/api/observations`;
    return taskPrefix ? `${taskPrefix}/${fixedKind}/api/observations` : "/api/observations";
}

export function ObservationApp({ fixedKind }: ObservationAppProps) {
    const [observations, setObservations] = useState<Observation[]>([]);
    const [kind, setKind] = useState<ObservationKind>(fixedKind ?? "land");
    const [animal, setAnimal] = useState("");
    const [streamUrl, setStreamUrl] = useState("");
    const [observedAt, setObservedAt] = useState(currentLocalDateTime);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        const query = fixedKind ? `?kind=${fixedKind}` : "";
        const apiPath = observationsApiPath(fixedKind);
        let active = true;

        fetch(`${apiPath}${query}`)
            .then(async (response) => {
                if (!response.ok) {
                    throw new Error(`Could not load observations (${response.status})`);
                }
                return (await response.json()) as { observations: Observation[] };
            })
            .then((result) => {
                if (active) {
                    setObservations(result.observations);
                    setError(null);
                }
            })
            .catch((cause: unknown) => {
                if (active) {
                    setError(cause instanceof Error ? cause.message : "Could not load observations");
                }
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [fixedKind]);

    async function submitObservation(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setSaving(true);
        setError(null);

        const timestamp = new Date(observedAt);
        if (Number.isNaN(timestamp.getTime())) {
            setError("Enter a valid observation date and time");
            setSaving(false);
            return;
        }

        const observation: CreateObservation = {
            kind: fixedKind ?? kind,
            animal: animal.trim(),
            streamUrl: streamUrl.trim(),
            observedAt: timestamp.toISOString(),
        };

        try {
            const response = await fetch(observationsApiPath(fixedKind), {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(observation),
            });
            const result = (await response.json()) as { observation?: Observation; error?: string };
            const savedObservation = result.observation;
            if (!response.ok || !savedObservation) {
                throw new Error(result.error ?? `Could not save observation (${response.status})`);
            }

            setObservations((current) => [savedObservation, ...current]);
            setAnimal("");
            setStreamUrl("");
            setObservedAt(currentLocalDateTime());
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : "Could not save observation");
        } finally {
            setSaving(false);
        }
    }

    return (
        <Stack gap="lg">
            <section>
                <Title order={1}>Wildlife observations</Title>
                <Text c="dimmed" mt="xs">
                    Log which animal appeared, when it was seen, and the stream where it appeared.
                </Text>
            </section>

            <form onSubmit={submitObservation}>
                <Stack gap="sm" maw={560}>
                    <Title order={2}>Add an observation</Title>
                    {!fixedKind && (
                        <Select
                            label="Habitat"
                            value={kind}
                            onChange={(value) => {
                                if (value === "land" || value === "sea") setKind(value);
                            }}
                            data={[
                                { value: "land", label: "Land and air" },
                                { value: "sea", label: "Sea" },
                            ]}
                            allowDeselect={false}
                            required
                        />
                    )}
                    <TextInput
                        label="Animal"
                        value={animal}
                        onChange={(event) => setAnimal(event.currentTarget.value)}
                        maxLength={100}
                        required
                    />
                    <TextInput
                        label="Stream URL"
                        type="url"
                        value={streamUrl}
                        onChange={(event) => setStreamUrl(event.currentTarget.value)}
                        placeholder="https://example.org/live-cam"
                        required
                    />
                    <TextInput
                        label="Observed at"
                        type="datetime-local"
                        value={observedAt}
                        onChange={(event) => setObservedAt(event.currentTarget.value)}
                        required
                    />
                    <Group>
                        <Button type="submit" loading={saving}>Save observation</Button>
                    </Group>
                </Stack>
            </form>

            <section>
                <Title order={2} mb="sm">Observation log</Title>
                {error && <Alert color="red" mb="sm" title="Request failed">{error}</Alert>}
                {loading ? (
                    <Text>Loading observations...</Text>
                ) : observations.length === 0 ? (
                    <Text c="dimmed">No observations have been recorded yet.</Text>
                ) : (
                    <Table.ScrollContainer minWidth={620}>
                        <Table striped highlightOnHover>
                            <Table.Thead>
                                <Table.Tr>
                                    {!fixedKind && <Table.Th>Habitat</Table.Th>}
                                    <Table.Th>Animal</Table.Th>
                                    <Table.Th>Observed at</Table.Th>
                                    <Table.Th>Stream</Table.Th>
                                </Table.Tr>
                            </Table.Thead>
                            <Table.Tbody>
                                {observations.map((observation) => (
                                    <Table.Tr key={observation.id}>
                                        {!fixedKind && <Table.Td>{observation.kind === "land" ? "Land and air" : "Sea"}</Table.Td>}
                                        <Table.Td>{observation.animal}</Table.Td>
                                        <Table.Td>{displayDate(observation.observedAt)}</Table.Td>
                                        <Table.Td>
                                            <a href={observation.streamUrl} target="_blank" rel="noreferrer">
                                                Open stream
                                            </a>
                                        </Table.Td>
                                    </Table.Tr>
                                ))}
                            </Table.Tbody>
                        </Table>
                    </Table.ScrollContainer>
                )}
            </section>
        </Stack>
    );
}
