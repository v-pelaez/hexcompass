# Forgejo workflows

These workflows run on the private Forgejo (`<REGISTRY_HOST>`). Forgejo reads
`.forgejo/workflows/` and then ignores `.github/workflows/`; GitHub ignores `.forgejo/`.
GitHub is only a mirror with Actions turned off, so only the workflows here run.

## What each workflow does

| File | Runs on | What it does |
| --- | --- | --- |
| `workflows/ci.yml` | pull requests | Lint, typecheck, tests, data and schema validation and `npm run generate`, then builds the site image and checks its contents. Publishes nothing. |
| `workflows/publish-image.yml` | push to `main`, manual run | Job `verify`: all the checks (strict validation too) and saves the generated site. Job `publish-image`: builds the image from that site, checks it, and only as the last step pushes `<REGISTRY_HOST>/<owner>/hexcompass:sha-<commit>`. It prints `digest=sha256:...`; the owner signs `image=<REGISTRY_HOST>/<owner>/hexcompass@<that digest>` in the tag message (the deploy tools find it themselves). The full `image=` line is not printed because Forgejo hides in the logs every value equal to a secret, and the owner's user name (the value of `REGISTRY_USER`) is part of the image path, so it would come out as `image=<REGISTRY_HOST>/***/hexcompass@...` and could not be copied. |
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

## Variables

Set them as Actions variables at the user level in Forgejo (user settings > Actions >
Variables), so every repository of the owner can use them. They are not secret, and no
file in this repository holds their values. The workflows check each one before using it
and stop if it does not match.

| Variable | What it holds | Expected format |
| --- | --- | --- |
| `REGISTRY_HOST` | Host (and optional port) of the Forgejo package registry. The image is `<REGISTRY_HOST>/<owner>/hexcompass`, where `<owner>/hexcompass` is the repository path. | Letters, digits, dots and hyphens, optional `:port` |
| `VPS_HOST` | Host name or address of the VPS drop-off. | Letters, digits, dots and hyphens |
| `VPS_PORT` | SSH port of the VPS. | A number from 1 to 65535 |
| `DROPOFF_USER` | The drop-off user on the VPS that receives the files over sftp. | A Linux user name: `^[a-z_][a-z0-9_-]{0,31}$` |
| `VPS_HOST_KEY` | Public host key of the VPS, pinned so the runner only talks to the real server. | The full `known_hosts` line: `[<VPS_HOST>]:<VPS_PORT> <key type> <base64>` (`<VPS_HOST> <key type> <base64>` when the port is 22). On the server: `awk '{ print "[<vps-host>]:<port>", $1, $2 }' /etc/ssh/ssh_host_ed25519_key.pub` |

## Guard test for private values

`scripts/build-site-image.test.ts` scans every tracked file for generic leaks (SSH public
key material, redaction placeholders) and checks that the workflows pass the port, the
sftp target and the image name only through variables. It holds no private value itself.
To also reject exact private values, list them (one per line, `#` comments allowed) in the
ignored file `.private-literals` at the repository root, or set the `PRIVATE_LITERALS`
environment variable (newline or comma separated). Without either, that one test is
skipped.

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

## Protect branches and tags (required)

This is a required setup step. In the Forgejo repository settings, allow only the owner
(`<owner>`) to push, with three rules:

- Settings > Branches: a rule for `main` and a rule for `**` (every other branch), each
  with the push whitelist limited to the owner.
- Settings > Tags: a protected tag rule `*`, limited to the owner.

Why: Forgejo has no `permissions:` block, so the automatic token of a job can write to the
repository. The `verify` jobs run npm packages, and a compromised package could use that
token. It was tested on a disposable Forgejo 17.0.3 with runner 13.3.0. With only `main`
protected, the job token could push another branch or a tag holding a new workflow, start
it through the workflow dispatch API, and that workflow read the repository secrets. With
the three rules, all those pushes (also `refs/for/main`) were refused and the dispatch had
nothing to run. The token also could not open or merge a pull request, nor change the
protection.

This reduces the risk, it does not remove it. What stops a deploy is still the owner's
signature on the deploy tag.

## Use it in another site

1. Copy `scripts/build-site-image.sh`, `scripts/verify-site-image.sh` and
   `scripts/stage-site-image.sh`, plus the three files in `.forgejo/workflows/`.
   A site may keep its own staging and verify scripts, as long as staging produces
   `<context>/site/` and verify accepts a `docker save` tar and the commit.
2. In `scripts/build-site-image.sh`, change the variables at the top: `TITLE`,
   `DESCRIPTION`, `LICENSE` and `DEFAULT_REPO_URL`.
3. The image name is built from `REGISTRY_HOST` and the repository path, so
   `publish-image.yml` needs no change.
4. In `deploy.yml`, change `tags:` and `TARGET=`.
5. Change the build commands in `ci.yml` and the `verify` job of `publish-image.yml`
   (lint, tests, `npm run generate`) if the site is built differently.
6. Check the variables (user level, so usually nothing to do) and add the secrets from
   the tables above to the new repository.
7. Protect the branches and tags as described in "Protect branches and tags (required)".
