# Syncing the docs with the Obsidian vault

Libaraxia's docs are kept in two places at once: this repository, where
agents read and write them, and Phil's Obsidian vault, where he reads and
edits them on any device. Unison copies each edit to the other side within
a minute. The setup is shared with glitchRx and photoRx: one timer, one
script, a profile per project. The full description (how conflicts work,
fixing one, adding a project, a new machine) is glitchRx's
`~/coding/glitcharaxia/docs/vault-sync.md`; this page is only what's
particular to Libaraxia.

None of it lives in the repository: it's a few files in the home folder.

| What | Where |
|---|---|
| This project's profile | `~/.unison/docs-libaraxia.prf` (added 2026-12-19) |
| The vault folder | `~/Documents/planetB/tech-docs/projects/libaraxia/claude-docs/` |
| Backups of replaced files | `~/.local/share/unison-backups/libaraxia/` |
| Shared settings, script, timer | `~/.unison/docs-common.prf`, `~/.local/bin/docs-sync`, `~/.config/systemd/user/docs-sync.{service,timer}` |
| Current conflicts | `~/.local/state/docs-sync/problems` |

**What syncs:** `STATUS.md`, `README.md`, `CLAUDE.md`, `ROADMAP.md`,
`VOCAB.md`, `CHANGELOG.md`, the whole `docs/` folder (specs, the guide,
the archive, the README screenshots) and `site/README.md`. Code, `.py`
and `.html` files never do (`docs-common.prf`'s ignore list).

Phil's own notes in the vault's `libaraxia/` folder, outside
`claude-docs/` (`STATUS-todo.md`, `misc-tweaks.md`, the older specs), are
not synced: they stay his.

**Branches:** the sync follows the working tree, so checking out another
branch changes these files in the vault too, and switching back changes
them back. An edit made in the vault while a branch is checked out lands
on that branch.

## Everyday commands

```bash
docs-sync libaraxia                       # sync this project now
systemctl --user status docs-sync         # the last run: ok or failed
journalctl --user -u docs-sync -n 20      # what it said
ls ~/.local/share/unison-backups/libaraxia/   # replaced versions
```

**Removing it:** delete `~/.unison/docs-libaraxia.prf`. Nothing is deleted
on either side.
