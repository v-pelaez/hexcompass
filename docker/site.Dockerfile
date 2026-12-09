# The generated site, packaged as an image that is never run: a server unpacks the
# files under /site/ and serves them. `scratch` keeps the image to exactly those files,
# so there is nothing else to patch or audit, and there is deliberately no CMD or
# ENTRYPOINT.
#
# The build context is the staging directory made by scripts/stage-site-image.sh
# (a `site/` folder holding only the generated files and version.json), never the
# repository root. Which files the build may see is set in site.Dockerfile.dockerignore,
# which sits next to this file because Docker picks it up in preference to a
# `.dockerignore` in the context.
FROM scratch

# Plain metadata, not secrets: the commit and the repository URL
ARG COMMIT
ARG REPO_URL=https://github.com/v-pelaez/hexcompass

# `source` also links the registry package to this repository
LABEL org.opencontainers.image.title="HexCompass site" \
      org.opencontainers.image.description="Static build of the HexCompass site, packaged to be unpacked, not run" \
      org.opencontainers.image.source="${REPO_URL}" \
      org.opencontainers.image.revision="${COMMIT}" \
      org.opencontainers.image.licenses="MIT"

COPY site/ /site/
