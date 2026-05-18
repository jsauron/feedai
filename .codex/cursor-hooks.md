# Cursor Hooks Found

Global Cursor hook config was found at `~/.cursor/hooks.json`:

```json
{
  "version": 1,
  "hooks": {
    "stop": [
      {
        "command": "./hooks/check-dev-terminals.sh",
        "loop_limit": 8
      }
    ]
  }
}
```

The referenced script is `~/.cursor/hooks/check-dev-terminals.sh`.

This was not activated in Codex because Cursor hooks run on Cursor's agent lifecycle events, while Codex project instructions and automations use a different mechanism. If this behavior is needed in Codex, translate the intent into a project script or Codex automation rather than running the Cursor hook directly.
