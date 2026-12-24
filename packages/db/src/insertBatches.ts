// Postgres allows at most 65,535 bound parameters in one statement.
const INSERT_BATCH_SIZE = 1000;

export const toInsertBatches = <T>(rows: T[]): T[][] =>
  Array.from({ length: Math.ceil(rows.length / INSERT_BATCH_SIZE) }, (_, index) =>
    rows.slice(index * INSERT_BATCH_SIZE, (index + 1) * INSERT_BATCH_SIZE),
  );
