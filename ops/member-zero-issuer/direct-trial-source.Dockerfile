ARG BASE=asia-southeast1-docker.pkg.dev/myeongha/myeongha/family-pilot-worker@sha256:e43e20d566e74a40ece8c7b6e30321fc858ba7fca75f088b005383f69fff1726
FROM ${BASE}
USER root
ARG APP
COPY pilot-editorial.mjs /app/dist/pilot-editorial.mjs
COPY direct-trial-catalog.json patch-direct-trial-source.mjs /app/
COPY questions/ /myeongha-pilot-3460/docs/architecture/saju-editorial-questions-v1/
RUN node /app/patch-direct-trial-source.mjs
USER node
RUN cd /myeongha-pilot-3460 && node --input-type=module -e "import {loadPinnedProjection} from '/app/scripts/family-pilot-private-source.mjs'; await loadPinnedProjection()"
