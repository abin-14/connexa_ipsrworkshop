# 🚀 Load Balancing, Auto-scaling & Microservice Architecture Guide

## 📋 Overview
This guide implements enterprise-grade load balancing, auto-scaling, traffic management, and microservice architecture for your Node.js application on OpenShift.

## 🔧 What's Implemented

### **1. Auto-scaling & Load Balancing**
- **Horizontal Pod Autoscaler (HPA)**: 2-10 replicas based on CPU/Memory
- **Vertical Pod Autoscaler (VPA)**: Automatic resource optimization
- **Load Balancer**: External load balancer with health checks
- **Cluster Autoscaler**: Node-level scaling

### **2. Traffic Management**
- **Canary Deployments**: Gradual rollout (20% → 40% → 60% → 80% → 100%)
- **Service Mesh (Istio)**: Traffic routing and circuit breakers
- **Circuit Breaker**: Automatic failure handling
- **Traffic Splitting**: Version-based routing

### **3. Microservice Architecture**
- **Service Mesh**: Istio for service-to-service communication
- **API Gateway**: Centralized routing and management
- **Health Checks**: Enhanced readiness and liveness probes
- **Monitoring**: Comprehensive metrics and alerting

### **4. Resource Optimization (GreenOps)**
- **Resource Quotas**: Cost control and limits
- **Right-sizing**: Automatic container resource optimization
- **Energy Efficiency**: Smart scaling during low-traffic hours
- **Carbon Footprint**: Monitoring and optimization

## 🚀 Quick Start

### **Step 1: Deploy the Application**
```bash
# Deploy your application
oc apply -f deploy.yaml

# Deploy microservice configuration
oc apply -f microservice-config.yaml

# Deploy monitoring and alerts
oc apply -f monitoring-alerts.yaml
```

### **Step 2: Run the Setup Script**
```bash
# Make the script executable
chmod +x setup-load-balancing.sh

# Run the setup script
./setup-load-balancing.sh
```

### **Step 3: Verify Deployment**
```bash
# Check HPA status
oc get hpa

# Check VPA status
oc get vpa

# Check pod scaling
oc get pods -w

# Check services
oc get services

# Check routes
oc get routes
```

## 📊 Monitoring & Metrics

### **Available Endpoints**
- **Health Check**: `https://your-route/ready`
- **Liveness**: `https://your-route/live`
- **Metrics**: `https://your-route/metrics`
- **Security Status**: `https://your-route/security-status`

### **Key Metrics**
- **Request Rate**: `rate(http_requests_total[5m])`
- **Response Time**: `histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m]))`
- **Memory Usage**: `nodejs_memory_usage_bytes{type="heapUsed"}`
- **CPU Usage**: `rate(process_cpu_seconds_total[5m]) * 100`
- **Active Connections**: `http_active_connections`

## 🔄 Auto-scaling Configuration

### **Horizontal Pod Autoscaler**
```yaml
minReplicas: 2
maxReplicas: 10
cpuTarget: 70%
memoryTarget: 80%
```

### **Vertical Pod Autoscaler**
```yaml
minCPU: 50m
maxCPU: 500m
minMemory: 128Mi
maxMemory: 1Gi
```

### **Scaling Behavior**
- **Scale Up**: 50% increase or +2 pods every 60s
- **Scale Down**: 10% decrease every 60s
- **Stabilization**: 60s up, 300s down

## 🚦 Traffic Management

### **Canary Deployment**
1. **20%** traffic to new version (10 minutes)
2. **40%** traffic to new version (10 minutes)
3. **60%** traffic to new version (10 minutes)
4. **80%** traffic to new version (10 minutes)
5. **100%** traffic to new version

### **Circuit Breaker**
- **Failure Threshold**: 3 consecutive errors
- **Ejection Time**: 30 seconds
- **Max Ejection**: 50% of pods

## 💰 Cost Optimization (GreenOps)

### **Resource Quotas**
- **CPU Requests**: 4 cores
- **Memory Requests**: 8Gi
- **CPU Limits**: 8 cores
- **Memory Limits**: 16Gi
- **Max Pods**: 20

### **Energy Efficiency**
- **Low Traffic Hours**: 2 AM - 6 AM (scale down)
- **Spot Instances**: For non-critical workloads
- **Predictive Scaling**: Based on historical data

## 🚨 Alerting

### **Critical Alerts**
- **High CPU Usage**: >80% for 5 minutes
- **High Memory Usage**: >85% for 5 minutes
- **High Latency**: >1s 95th percentile for 5 minutes
- **High Error Rate**: >5% for 5 minutes
- **Pod Crashes**: Immediate alert

### **Warning Alerts**
- **Resource Quota**: >90% usage
- **HPA Scaling**: Scaling events
- **Circuit Breaker**: Activation events

## 🔧 OpenShift CLI Commands

### **Scaling Commands**
```bash
# Manual scaling
oc scale deployment my-nodejs --replicas=5

# Check HPA
oc get hpa nodejs-hpa

# Check VPA
oc get vpa nodejs-vpa

# Check scaling events
oc get events --field-selector reason=SuccessfulRescale
```

### **Traffic Management**
```bash
# Check canary deployment
oc get rollout nodejs-rollout

# Pause canary deployment
oc patch rollout nodejs-rollout --type='merge' -p='{"spec":{"strategy":{"canary":{"pause":{}}}}}'

# Resume canary deployment
oc patch rollout nodejs-rollout --type='merge' -p='{"spec":{"strategy":{"canary":{"pause":null}}}}'
```

### **Monitoring Commands**
```bash
# Check metrics
oc get servicemonitor nodejs-monitor

# Check alerts
oc get prometheusrule nodejs-production-alerts

# Check resource usage
oc top pods
oc top nodes
```

## 📈 Performance Optimization

### **Application Level**
- **Compression**: Gzip enabled
- **Caching**: Response caching
- **Connection Pooling**: Max 100 connections
- **Graceful Shutdown**: SIGTERM handling

### **Infrastructure Level**
- **Resource Limits**: CPU/Memory limits
- **Health Checks**: Enhanced probes
- **Load Balancing**: Round-robin distribution
- **Service Mesh**: Istio optimization

## 🔒 Security Integration

### **Security Features**
- **Non-root containers**: UID 1000
- **Read-only filesystem**: Security hardening
- **Network policies**: Traffic restrictions
- **TLS termination**: Edge encryption
- **Rate limiting**: DoS protection

## 📋 Troubleshooting

### **Common Issues**
1. **Pods not scaling**: Check HPA metrics and resource limits
2. **High latency**: Check circuit breaker and connection pooling
3. **Memory issues**: Check VPA recommendations
4. **Traffic routing**: Check Istio VirtualService configuration

### **Debug Commands**
```bash
# Check pod logs
oc logs deployment/my-nodejs

# Check HPA status
oc describe hpa nodejs-hpa

# Check VPA status
oc describe vpa nodejs-vpa

# Check service mesh
oc get virtualservice
oc get destinationrule
```

## 🎯 Next Steps

1. **Monitor Performance**: Use Grafana dashboard
2. **Tune Scaling**: Adjust HPA/VPA parameters
3. **Optimize Costs**: Review resource usage
4. **Enhance Security**: Implement additional policies
5. **Scale Testing**: Load test your application

## 📚 Additional Resources

- [OpenShift Auto-scaling Documentation](https://docs.openshift.com/container-platform/4.12/nodes/pods/nodes-pods-autoscaling.html)
- [Istio Service Mesh](https://istio.io/latest/docs/)
- [Prometheus Monitoring](https://prometheus.io/docs/)
- [GreenOps Best Practices](https://www.cncf.io/reports/cloud-native-sustainability/)

---

**🎉 Your application now has enterprise-grade load balancing, auto-scaling, traffic management, and microservice architecture!**
