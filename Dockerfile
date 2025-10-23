# Install the app dependencies in a full Node docker image
FROM registry.access.redhat.com/ubi8/nodejs-18:latest AS builder

# Create app directory
WORKDIR /opt/app-root/src

# Copy package files
COPY package.json package-lock.json* ./

# Install app dependencies with security audit
RUN \
  if [ -f package-lock.json ]; then npm ci --only=production && npm audit --audit-level=moderate; \
  else npm install --only=production && npm audit --audit-level=moderate; \
  fi

# Copy the dependencies into a minimal Node docker image
FROM registry.access.redhat.com/ubi8/nodejs-18-minimal:latest

# Create non-root user for security
RUN groupadd -r nodejs && useradd -r -g nodejs nodejs

# Set working directory
WORKDIR /opt/app-root/src

# Copy dependencies from builder stage
COPY --from=builder /opt/app-root/src/node_modules ./node_modules

# Copy application code
COPY . .

# Change ownership to non-root user
RUN chown -R nodejs:nodejs /opt/app-root/src

# Switch to non-root user
USER nodejs

# Security environment variables
ENV NODE_ENV=production
ENV PORT=3001
ENV NODE_OPTIONS="--max-old-space-size=512"

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3001/ready', (res) => { process.exit(res.statusCode === 200 ? 0 : 1) })"

# Expose port
EXPOSE 3001

# Start the application
CMD ["npm", "start"]
