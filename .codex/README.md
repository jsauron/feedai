# Cursor to Codex Migration

This directory mirrors the project-specific Cursor agent setup for Codex use.

## Mapping

- Cursor rules in `.cursor/rules/*.mdc` were consolidated into root `AGENTS.md`, which Codex reads as project instructions.
- Cursor agents in `.cursor/agents/*.md` were copied to `.codex/agents/`.
- Cursor skills in `.cursor/skills/*/SKILL.md` were copied to `.codex/skills/`.
- Cursor commands in `.cursor/commands/*.md` were copied to `.codex/commands/`.
- User-level Cursor commands from `~/.cursor/commands/*.md` were copied to `.codex/cursor-global-commands/`.
- Product context from `.cursor/product/*.md` was copied to `.codex/product/`.

## How Codex Should Use This

`AGENTS.md` is the active project instruction file. It tells Codex when to consult these migrated files:

- Role guidance: `.codex/agents/`
- Domain skill guidance: `.codex/skills/`
- Command workflows: `.codex/commands/` and `.codex/cursor-global-commands/`
- Product context: `.codex/product/`

## Notes

Cursor hooks from `~/.cursor/hooks.json` were not enabled for Codex because Cursor hooks and Codex automations/hooks do not share the same runtime contract. The relevant hook reference is preserved in `.codex/cursor-hooks.md`.
