# Local-First Architecture

## Direction

The preferred mobile product direction is now:

- core state on the user's device
- network only for optional helpers
- no required always-on backend for the main decision loop

## Core Principles

- `items` live on-device
- drafts live on-device
- savings and insight summaries are derived on-device
- optional network calls are enhancement-only

## Good Network Uses

- OCR
- richer URL parsing
- optional AI recommendation upgrades
- optional backup/sync
- optional remote config

## Flutter Implication

The default Flutter repository path should be:

- local repository
- local draft repository
- local summary repository

The existing API repositories stay available as an optional remote mode.

## Current Implementation Progress

- `shared_preferences` added as the first local persistence layer
- item repository now has a local persisted implementation
- draft repository now has a local persisted implementation
- savings summary now has a local derived implementation

## Planned Next Local-First Steps

1. Replace `shared_preferences` item persistence with SQLite or Isar once the schema grows.
2. Add migration/version handling for local data.
3. Add optional export/import or backup.
4. Keep OCR/link parsing as opt-in network helpers instead of core dependencies.
