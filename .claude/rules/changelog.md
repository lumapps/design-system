---
paths:
    - CHANGELOG.md
---

# CHANGELOG.md entries

The changelog is for the consumers of the published npm packages: `@lumx/core`, `@lumx/react`, `@lumx/vue`, `@lumx/icons`.

## What to list

List only the changes that a consumer sees through the public surface of a package:

-   The `exports` field of its `package.json`.
-   The index barrels that these exports point to.

Check the barrel before you write an entry. A file in `src/` is not public until a barrel exports it (for example, `@lumx/core` exports no focus utils).
Leave out internal refactors, tests, stories, docs site and tooling changes.

## Entry format

Add the entry under `## [Unreleased]`, in one of these sections, in this order:
`### Added`, `### Changed`, `### Deprecated`, `### Removed`, `### Fixed`, `### Security`.

```md
### Fixed

-   `@lumx/react`, `@lumx/vue`:
    -   `Component`: <consumer-visible change>.
```

-   Group the entries under the list of packages they apply to.
    Reuse the package line that already exists in the section.
-   Start each nested entry with the component or export name in backticks.
-   Describe the change as the consumer sees it: the prop, event, slot or behavior.

## Section sets the release type

The CD workflow (`cd-publish.yml`) picks the version bump from the `[Unreleased]` section,
with `detectReleaseType` in `dev-packages/changelog-utils/index.js`:

| Content of `[Unreleased]`                         | Release |
| ------------------------------------------------- | ------- |
| `[BREAKING]` in any entry, or a `Removed` section | major   |
| An `Added`, `Changed` or `Deprecated` section     | minor   |
| Only `Fixed`, `Security` or other sections        | patch   |

Pick the section for the bump that the change deserves.
Mark a breaking change with `_[BREAKING]_` at the start of the entry.
