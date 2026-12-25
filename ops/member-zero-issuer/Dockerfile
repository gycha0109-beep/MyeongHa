# Build from an exact reviewed Git commit, never a developer workspace.
FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.json tsconfig.build.json ./
COPY api/ api/
COPY apps/ apps/
COPY packages/ packages/
COPY scripts/ scripts/
COPY test/ test/
COPY docs/ docs/
COPY cloudflare/ cloudflare/
COPY workers/ workers/
RUN npm ci --no-audit --no-fund && npm run build && npm prune --omit=dev --no-audit --no-fund
FROM node:24-bookworm-slim AS fonts
RUN apt-get update && apt-get install -y --no-install-recommends fonts-noto-cjk python3-fonttools \
 && mkdir /out \
 && python3 -c "from fontTools.ttLib import TTCollection; fonts=TTCollection('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc').fonts; out=[f for f in fonts if f['name'].getDebugName(1)=='Noto Sans CJK KR']; assert len(out)==1; out[0].save('/out/NotoSansCJKkr-Regular.otf')" \
 && cp /usr/share/doc/fonts-noto-cjk/copyright /out/FONT-LICENSE.txt \
 && rm -rf /var/lib/apt/lists/*
FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/package.json ./
COPY --from=build /app/dist/ ./dist/
COPY --from=build /app/apps/web/ui-i18n-saju-editorial-copy-v1.js ./dist/apps/web/ui-i18n-saju-editorial-copy-v1.js
COPY --from=build /app/node_modules/ ./node_modules/
COPY --from=build /app/apps/api/assets/reading-pdf/ ./apps/api/assets/reading-pdf/
COPY --from=build /app/scripts/operations/run-production-member-zero-job-v1.mjs ./scripts/operations/
COPY --from=fonts /out/ ./pilot-font/
USER node
ENTRYPOINT ["node","scripts/operations/run-production-member-zero-job-v1.mjs"]
