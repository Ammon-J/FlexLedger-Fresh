FROM denoland/deno:latest

WORKDIR /app

# Copy dependency manifests first for Docker layer caching
COPY deno.json deno.lock ./
RUN deno install

# Copy application source and build the Fresh production bundle
COPY . .
RUN deno task build

EXPOSE 8080

CMD ["deno", "serve", "-A", "--port", "8080", "_fresh/server.js"]