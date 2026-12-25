# The existing production issuer's environment, entrypoint, dependencies, and
# embedded CJK font are preserved. Only reviewed compiled locale files change.
ARG BASE
FROM ${BASE}
USER root
COPY dist/ /app/dist/
USER node
