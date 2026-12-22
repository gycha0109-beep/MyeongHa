FROM myeongha-member-zero-source:verified-base
USER root
ARG APP
COPY pilot-editorial.mjs /app/dist/pilot-editorial.mjs
COPY direct-trial-catalog.json patch-direct-trial-source.mjs /app/
COPY questions/ /myeongha-pilot-3460/docs/architecture/saju-editorial-questions-v1/
RUN node /app/patch-direct-trial-source.mjs
USER node
RUN cd /myeongha-pilot-3460 && node --input-type=module -e "import {loadPinnedProjection} from '/app/scripts/family-pilot-private-source.mjs'; await loadPinnedProjection()"
