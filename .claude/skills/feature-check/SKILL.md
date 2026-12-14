---
name: feature-check
description: Use EVERY time you open, change or test a feature/page of the AICS Guidance system (dashboard, cases, due process, parents, concerns, reports, settings, portal). Before coding, list what to REMOVE, ADD, CHANGE or ADJUST in that feature, and look at the real screen before saying "done".
---

# Feature check (every feature you touch)

## 1. Before editing: suggest first
Open the feature's code AND look at it running (screenshot at 1366×768, light + dark).
Then give the user a short list in Taglish:

| Tanggalin (remove) | Idagdag (add) | Baguhin (change) | I-adjust (polish) |

Check each item against:
- **Scope** (CLAUDE.md "Out of scope" + removed-forever list). Flag anything there.
- **Data safety / manuscript anchors.** Audit trail cannot be edited, so records must not be
  hard-deleted. Example: a "Delete case" button in due process is wrong. Use "Withdraw / Mark
  as filed in error" with a reason; keep the record and audit entry.
- **Due process logic:** no skipped steps, no going back without reason, every step says what is next.
- **UX Golden Rules 1–11** (one main action, no dead ends, plain words, pending first,
  clickable looks clickable, say what happened, undo/confirm, fits 1366×768, no lag,
  first-visit guide).
- **Big data:** 400+ students / many cases means search-first pickers and pagination, never a
  full scroll list.
- **Noise:** repeated text, "0" badges, legends that explain unclear design, duplicate controls.

Mark the most important item. Do not remove or add features without the user's OK.
Small fixes such as typos, contrast and labels can be done right away.

## 2. After editing: verify for real
- `npx tsc --noEmit -p tsconfig.json` clean.
- Look at the actual screen (screenshot) in both themes at 1366×768. Never report "done"
  from a type-check only.
- Report: what changed, what was checked on screen, what is still not right.
