FROM node:24-alpine
WORKDIR /service
COPY --chmod=0444 package.json gateway.js server.mjs ./
ENV NODE_ENV=production PORT=8080
USER node
EXPOSE 8080
CMD ["node","server.mjs"]
