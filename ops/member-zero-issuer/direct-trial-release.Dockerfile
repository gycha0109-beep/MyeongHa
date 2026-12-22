FROM asia-southeast1-docker.pkg.dev/myeongha/myeongha/family-pilot-worker@sha256:853902d955a9fdf5f7e3d20212cebfa0063b419aacdf41f982e2feb6127f0db9
USER root
COPY direct-trial-catalog.json /app/
COPY patch-direct-trial-release.mjs /app/patch-release.mjs
RUN node /app/patch-release.mjs
USER node
