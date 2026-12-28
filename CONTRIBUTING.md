# Contributing

Ask questions in an issue on GitHub. Changes from the Swell team go through pull requests on GitHub. Each pull request keeps the invariants in [ARCHITECTURE.md](ARCHITECTURE.md) and follows [AGENTS.md](AGENTS.md).

## Releases

A release is published from `main`:

1. In [CHANGELOG.md](CHANGELOG.md), move the entries under `[Unreleased]` to a heading for the new version with its date.
2. Bump the version by the rules in [ARCHITECTURE.md → Versioning](ARCHITECTURE.md#versioning): `npm version patch`, `minor` or `major`, with `--no-git-tag-version`.
3. Run the full check and pack the package: `npm run release`.
4. Commit both to `main` and push. The workflow `Test` runs the full check on GitHub, on Linux: wait for it to pass.
5. Create a release on GitHub from `main` with the new tag `v<version>`. The workflow `Publish to npm` runs the full check, which builds the package, and publishes it. It needs no token: on npm, in the settings of the package, this repository and `publish.yaml` are its trusted publisher. When a step fails, nothing is published: run the job again if npm or the network failed; if the code did, delete the release and its tag, fix `main` and release again. The package is public on npm (`publishConfig.access`), so apps and storefronts install it without a token.

The Swell platform serves the kit at `/.swell/ui/v<major>/` from the version of `@swell/swell-ui` that swell-admin depends on, so a release reaches apps and storefronts once swell-admin takes the new version and deploys.
