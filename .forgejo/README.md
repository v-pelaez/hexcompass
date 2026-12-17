# Forgejo workflows

These workflows run on the private Forgejo (`git.home.vpelaez.com`). Forgejo reads
`.forgejo/workflows/` and then ignores `.github/workflows/`; GitHub ignores `.forgejo/`.
So the two sets never run twice, and the GitHub ones are untouched.

## What each workflow does

| File | Runs on | What it does |
| --- | --- | --- |
| `workflows/ci.yml` | pull requests | The same checks as the GitHub CI, then builds the site image and checks its contents. Publishes nothing. |
| `workflows/publish-image.yml` | push to `main`, manual run | Job `verify`: all the checks (strict validation too) and saves the generated site. Job `publish-image`: builds the image from that site, checks it, and only as the last step pushes `git.home.vpelaez.com/vpelaez/hexcompass:sha-<commit>`. It prints `image=<image>@sha256:...`, the line the owner signs in the tag message. |
| `workflows/deploy.yml` | tags `deploy-hexcompass-*` | Copies the signed tag and the image it names to the VPS drop-off. The server picks it up from there. |

There are two jobs in `publish-image.yml` on purpose: the token that can write packages is
never in a container where npm packages have run.

## Why skopeo and tar, not Docker, crane or umoci

The runner has no Docker and no privileges, so `docker build` is not possible.

- The layer is a plain `tar` of the `site/` folder, and the image description (platform
  and labels) is a small JSON file written by `scripts/build-site-image.sh`.
- `skopeo` copies an image between formats and registries. We use it to turn that into an
  OCI image on disk, to make a `docker save` style archive (so
  `scripts/verify-site-image.sh` can check it unchanged) and to push the exact same files.
- `crane` was not chosen: `crane append` leaves the OS and architecture empty, and
  `crane mutate` needs the image to be in a registry first, so something would be
  published before it is checked.
- `umoci` was tried: its layers have no tar end-of-archive marker, so GNU tar (and so the
  verify script) reports an error on them.

`skopeo` comes from `apt`; `tar`, `node` and `sha256sum` are already on the runner.

## Secrets

Set them in the repository settings on Forgejo.

| Secret | Permission | Used by |
| --- | --- | --- |
| `REGISTRY_USER` | the Forgejo user that owns the tokens | `publish-image.yml`, `deploy.yml` |
| `REGISTRY_PUBLISH_TOKEN` | token with `write:package` | `publish-image.yml` |
| `REGISTRY_TOKEN` | token with `read:package` only | `deploy.yml` |
| `DROPOFF_SSH_KEY` | private key of the drop-off user on the VPS | `deploy.yml` |

The publish token is separate from the read token on purpose: delivering a tag never
needs to write anything.

## Protect `main`

This is required. In the Forgejo repository, go to Settings > Branches and add a
protection rule for `main` with the push whitelist limited to the owner (`vpelaez`).

Forgejo has no `permissions:` block, so the automatic token of a job can write to the
repository. The `verify` jobs run npm packages, and a compromised package could use that
token to push changed scripts or workflows to `main`. A later run would then execute them
with `REGISTRY_PUBLISH_TOKEN` or `DROPOFF_SSH_KEY`. With the rule, that push is refused.

## Use it in another site

1. Copy `scripts/build-site-image.sh`, `scripts/verify-site-image.sh` and
   `scripts/stage-site-image.sh`, plus the three files in `.forgejo/workflows/`.
   A site may keep its own staging and verify scripts, as long as staging produces
   `<context>/site/` and verify accepts a `docker save` tar and the commit.
2. In `scripts/build-site-image.sh`, change the variables at the top: `TITLE`,
   `DESCRIPTION`, `LICENSE` and `DEFAULT_REPO_URL`.
3. In `publish-image.yml`, change `IMAGE=` in the push step.
4. In `deploy.yml`, change `tags:`, `TARGET=`, `IMAGE=` (and `VPS_HOST_KEY` only if the
   server changed).
5. Change the build commands in `ci.yml` and the `verify` job of `publish-image.yml`
   (lint, tests, `npm run generate`) if the site is built differently.
6. Add the secrets from the table above to the new repository.
7. Protect `main` as described in "Protect `main`".
