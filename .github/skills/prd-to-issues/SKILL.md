---
name: prd-to-issues
description: Turn a PRD or plan into a dependency-aware GitHub issue breakdown for implementation. Use when converting a requirements document, product plan, milestone plan, or plan.md into epics and trackable issues.
argument-hint: "Optional PRD path, target repository, or scope"
---

Convert a planning document into a reviewable GitHub issue set. Default to `plan.md` in the current workspace unless the user names another path or repository.

## 1. Load and scope

1. Read the PRD or plan completely.
2. Confirm the target repository with `gh repo view --json nameWithOwner,url`.
3. Confirm the implementation scope. If the request names a milestone, section, or feature, include only that scope; otherwise include all MVP work.
4. List the document's milestones, deliverables, dependencies, risks, validation requirements, and out-of-scope boundaries.

Done when the source, target repository, and included scope are explicit.

## 2. Build the issue breakdown

Create a hierarchy that is small enough to execute and traceable to the source.

- Prefer one issue for one independently reviewable deliverable.
- Use milestone sections as the main grouping signal.
- Use an epic only when several issues share a real implementation boundary.
- Keep cross-cutting concerns such as security, privacy, accessibility, and observability in the relevant issues instead of creating status-only issues.
- Split integration work, not implementation details, into separate issues.
- Preserve each issue's acceptance criteria, including test and exit criteria from the source.
- State dependencies with issue references or "Blocked by" dependencies once the issues exist.
- Leave out-of-scope work out unless it is needed to explain a boundary.

Every issue must contain:

```md
## Summary

<What this deliverable changes>

## Source

- <PRD section or milestone>

## Scope

- <Included work>

## Acceptance criteria

- [ ] <Observable result>
- [ ] <Test or validation result>

## Dependencies

- <Issue or deliverable, or "None">

## Out of scope

- <Relevant excluded behavior>
```

Do not invent requirements, estimates, assignees, labels, or dates that the source does not provide.

## 3. Check for duplicates

Before previewing or creating:

1. Run `gh issue list --repo <owner/repo> --state all --limit 200 --json number,title,state,url,body`.
2. Compare existing titles and summaries with the proposed breakdown.
3. Report matches and do not create duplicates.

## 4. Preview, then create

Present the proposed issue set as a concise table: title, source section, dependencies, acceptance criteria count, and duplicate status.

Ask for confirmation before creating, updating, or labeling issues unless the user explicitly requested creation as part of the invocation.

After confirmation, create issues in dependency order with `gh issue create`. Use a milestone only when the target repository has a matching milestone.

Create epic-to-child relationships only through text in the issue body unless the repository provides a confirmed issue dependency mechanism.

## 5. Verify

After creation:

1. Re-query the created issues.
2. Confirm every issue title, source reference, and acceptance criterion.
3. Report issue URLs and any issues intentionally skipped as duplicates or out of scope.
