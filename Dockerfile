FROM node:24-alpine
WORKDIR /app
COPY --chown=node:node docs/ ./docs/
COPY --chown=node:node package.json server.js build.mjs start.mjs ./
RUN mkdir worker data && chown node:node worker data
USER node
RUN node build.mjs
EXPOSE 3000
CMD ["node","start.mjs"]
