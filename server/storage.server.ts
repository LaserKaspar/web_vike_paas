import type { CreateObservation, Observation, ObservationKind } from "../types/types";
import { pool } from "./db.server";

type ObservationRow = {
    id: string;
    kind: ObservationKind;
    animal: string;
    stream_url: string;
    observed_at: Date;
};

function toObservation(row: ObservationRow): Observation {
    return {
        id: row.id,
        kind: row.kind,
        animal: row.animal,
        streamUrl: row.stream_url,
        observedAt: row.observed_at.toISOString(),
    };
}

export async function getObservations(kind?: ObservationKind): Promise<Observation[]> {
    const result = kind
        ? await pool.query<ObservationRow>(
              `SELECT id, kind, animal, stream_url, observed_at
                 FROM observations
                WHERE kind = $1
                ORDER BY observed_at DESC, id DESC`,
              [kind],
          )
        : await pool.query<ObservationRow>(
              `SELECT id, kind, animal, stream_url, observed_at
                 FROM observations
                ORDER BY observed_at DESC, id DESC`,
          );
    return result.rows.map(toObservation);
}

export async function createObservation(observation: CreateObservation): Promise<Observation> {
    const { rows } = await pool.query<ObservationRow>(
        `INSERT INTO observations (kind, animal, stream_url, observed_at)
         VALUES ($1, $2, $3, $4)
         RETURNING id, kind, animal, stream_url, observed_at`,
        [observation.kind, observation.animal, observation.streamUrl, observation.observedAt],
    );
    return toObservation(rows[0]);
}
