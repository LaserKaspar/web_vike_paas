export type ObservationKind = "land" | "sea";

export type Observation = {
    id: string;
    kind: ObservationKind;
    animal: string;
    streamUrl: string;
    observedAt: string;
};

export type CreateObservation = Omit<Observation, "id">;