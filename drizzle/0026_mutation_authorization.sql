-- One ephemeral assertion per authenticated browser write transaction.
-- A rejected assertion rolls back its entire batch; successful batches delete it.
CREATE TABLE mutation_authorization_guards (
  id TEXT PRIMARY KEY NOT NULL,
  allowed INTEGER NOT NULL CONSTRAINT mutation_authorization_allowed CHECK (allowed = 1)
);
