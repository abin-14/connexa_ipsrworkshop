# Security Configuration Guide

## Environment Variables

Set the following environment variables in your OpenShift deployment:

```bash
NODE_ENV=production
PORT=3001
ALLOWED_ORIGINS=https://your-domain.com,https://www.your-domain.com
```

## Security Features Implemented

### 1. Application Security
- **Helmet.js**: Security headers (XSS protection, CSP, HSTS, etc.)
- **Rate Limiting**: Prevents DoS attacks (100 requests per 15 minutes in production)
- **Slow Down**: Progressive delays for repeated requests
- **CORS**: Configurable cross-origin resource sharing
- **Input Validation**: Express-validator for request validation
- **Compression**: Gzip compression for better performance

### 2. Container Security
- **Non-root User**: Application runs as non-root user (UID 1000)
- **Read-only Filesystem**: Container filesystem is read-only
- **Security Context**: Dropped all capabilities, no privilege escalation
- **Multi-stage Build**: Minimal attack surface with UBI8 minimal image
- **Security Audit**: npm audit runs during build process

### 3. OpenShift Security
- **Security Context**: Pod and container security contexts configured
- **Network Policies**: Restrictive network policies for pod communication
- **Resource Limits**: CPU and memory limits to prevent resource exhaustion
- **Health Checks**: Liveness and readiness probes for reliability
- **TLS Termination**: Edge TLS termination with redirect policy
- **Pod Disruption Budget**: High availability configuration

### 4. Monitoring & Logging
- **Security Endpoint**: `/security-status` for security monitoring
- **Structured Logging**: JSON logging with Pino
- **Error Handling**: Secure error handling without information leakage
- **Metrics**: Prometheus metrics for monitoring

## Deployment Checklist

1. ✅ Update `ALLOWED_ORIGINS` with your actual domain
2. ✅ Configure OpenShift secrets for sensitive data
3. ✅ Set up monitoring alerts for security events
4. ✅ Regular security updates for dependencies
5. ✅ Configure backup and disaster recovery
6. ✅ Set up log aggregation and analysis

## Security Monitoring

Monitor these endpoints:
- `/ready` - Application readiness
- `/live` - Application liveness
- `/metrics` - Prometheus metrics
- `/security-status` - Security configuration status

## Additional Recommendations

1. **Regular Updates**: Keep dependencies updated
2. **Vulnerability Scanning**: Use tools like Trivy or Clair
3. **Secrets Management**: Use OpenShift secrets for sensitive data
4. **Network Segmentation**: Implement proper network policies
5. **Backup Strategy**: Regular backups of application data
6. **Incident Response**: Have a plan for security incidents
