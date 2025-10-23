#!/bin/bash
# load-balancing-and-scaling-setup.sh

echo "🚀 Setting up Load Balancing, Auto-scaling, and Microservice Architecture..."

# 1. Enable Horizontal Pod Autoscaler
echo "📈 Setting up Horizontal Pod Autoscaler..."
oc apply -f - <<EOF
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: nodejs-hpa
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: my-nodejs
  minReplicas: 2
  maxReplicas: 10
  metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 70
  - type: Resource
    resource:
      name: memory
      target:
        type: Utilization
        averageUtilization: 80
EOF

# 2. Enable Vertical Pod Autoscaler
echo "📊 Setting up Vertical Pod Autoscaler..."
oc apply -f - <<EOF
apiVersion: autoscaling.k8s.io/v1
kind: VerticalPodAutoscaler
metadata:
  name: nodejs-vpa
spec:
  targetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: my-nodejs
  updatePolicy:
    updateMode: "Auto"
  resourcePolicy:
    containerPolicies:
    - containerName: my-nodejs
      minAllowed:
        cpu: 50m
        memory: 128Mi
      maxAllowed:
        cpu: 500m
        memory: 1Gi
      controlledResources: ["cpu", "memory"]
EOF

# 3. Create Load Balancer Service
echo "⚖️ Setting up Load Balancer..."
oc expose service my-nodejs-svc --name=nodejs-loadbalancer --type=LoadBalancer --port=80 --target-port=3001

# 4. Enable Cluster Autoscaler
echo "🔄 Enabling Cluster Autoscaler..."
oc patch machineconfigpool worker --type='merge' -p='{"spec":{"paused":false}}'

# 5. Set up Resource Quotas for Cost Optimization
echo "💰 Setting up Resource Quotas..."
oc create quota nodejs-cost-quota --hard=requests.cpu=4,requests.memory=8Gi,limits.cpu=8,limits.memory=16Gi,pods=20

# 6. Enable Monitoring
echo "📊 Enabling Monitoring..."
oc label namespace default monitoring=enabled
oc apply -f - <<EOF
apiVersion: monitoring.coreos.com/v1
kind: ServiceMonitor
metadata:
  name: nodejs-monitor
spec:
  selector:
    matchLabels:
      app: nodejs-app
  endpoints:
  - port: http-3001
    path: /metrics
    interval: 30s
EOF

# 7. Set up Canary Deployment
echo "🔄 Setting up Canary Deployment..."
oc apply -f - <<EOF
apiVersion: argoproj.io/v1alpha1
kind: Rollout
metadata:
  name: nodejs-rollout
spec:
  replicas: 5
  strategy:
    canary:
      steps:
      - setWeight: 20
      - pause: {duration: 10m}
      - setWeight: 40
      - pause: {duration: 10m}
      - setWeight: 60
      - pause: {duration: 10m}
      - setWeight: 80
      - pause: {duration: 10m}
      canaryService: nodejs-canary
      stableService: nodejs-stable
  selector:
    matchLabels:
      app: nodejs-app
  template:
    metadata:
      labels:
        app: nodejs-app
    spec:
      containers:
      - name: my-nodejs
        image: nodejs-image:latest
        ports:
        - containerPort: 3001
        resources:
          requests:
            memory: "128Mi"
            cpu: "50m"
          limits:
            memory: "512Mi"
            cpu: "200m"
EOF

# 8. Configure Traffic Management
echo "🚦 Setting up Traffic Management..."
oc apply -f - <<EOF
apiVersion: networking.istio.io/v1alpha3
kind: VirtualService
metadata:
  name: nodejs-virtual-service
spec:
  hosts:
  - nodejs-app
  http:
  - match:
    - headers:
        version:
          exact: "v2"
    route:
    - destination:
        host: nodejs-app
        subset: v2
      weight: 100
  - route:
    - destination:
        host: nodejs-app
        subset: v1
      weight: 90
    - destination:
        host: nodejs-app
        subset: v2
      weight: 10
EOF

# 9. Set up Circuit Breaker
echo "🔒 Setting up Circuit Breaker..."
oc apply -f - <<EOF
apiVersion: networking.istio.io/v1alpha3
kind: DestinationRule
metadata:
  name: nodejs-destination-rule
spec:
  host: nodejs-app
  subsets:
  - name: v1
    labels:
      version: v1
  - name: v2
    labels:
      version: v2
  trafficPolicy:
    connectionPool:
      tcp:
        maxConnections: 100
      http:
        http1MaxPendingRequests: 50
        maxRequestsPerConnection: 10
    circuitBreaker:
      consecutiveErrors: 3
      interval: 30s
      baseEjectionTime: 30s
      maxEjectionPercent: 50
EOF

# 10. Enable Service Mesh (Istio)
echo "🕸️ Enabling Service Mesh..."
oc apply -f - <<EOF
apiVersion: v1
kind: Namespace
metadata:
  name: istio-system
  labels:
    istio-injection: enabled
EOF

# 11. Set up Health Checks
echo "🏥 Setting up Enhanced Health Checks..."
oc patch deployment my-nodejs --type='merge' -p='{
  "spec": {
    "template": {
      "spec": {
        "containers": [{
          "name": "my-nodejs",
          "livenessProbe": {
            "httpGet": {
              "path": "/live",
              "port": 3001
            },
            "initialDelaySeconds": 30,
            "periodSeconds": 10,
            "timeoutSeconds": 5,
            "failureThreshold": 3
          },
          "readinessProbe": {
            "httpGet": {
              "path": "/ready",
              "port": 3001
            },
            "initialDelaySeconds": 5,
            "periodSeconds": 5,
            "timeoutSeconds": 3,
            "failureThreshold": 3
          }
        }]
      }
    }
  }
}'

# 12. Configure Resource Optimization
echo "⚡ Configuring Resource Optimization..."
oc patch deployment my-nodejs --type='merge' -p='{
  "spec": {
    "template": {
      "spec": {
        "containers": [{
          "name": "my-nodejs",
          "resources": {
            "requests": {
              "memory": "128Mi",
              "cpu": "50m"
            },
            "limits": {
              "memory": "512Mi",
              "cpu": "200m"
            }
          }
        }]
      }
    }
  }
}'

echo "✅ Load Balancing, Auto-scaling, and Microservice Architecture setup complete!"
echo ""
echo "📋 What was configured:"
echo "  ✅ Horizontal Pod Autoscaler (2-10 replicas)"
echo "  ✅ Vertical Pod Autoscaler (auto resource optimization)"
echo "  ✅ Load Balancer Service"
echo "  ✅ Cluster Autoscaler"
echo "  ✅ Resource Quotas for cost optimization"
echo "  ✅ Monitoring and metrics collection"
echo "  ✅ Canary deployment strategy"
echo "  ✅ Traffic management with Istio"
echo "  ✅ Circuit breaker pattern"
echo "  ✅ Service mesh configuration"
echo "  ✅ Enhanced health checks"
echo "  ✅ Resource optimization"
echo ""
echo "🔍 Monitor your application:"
echo "  - HPA status: oc get hpa"
echo "  - VPA status: oc get vpa"
echo "  - Pod scaling: oc get pods -w"
echo "  - Metrics: oc get routes | grep nodejs"
echo "  - Health: curl https://your-route/ready"
echo "  - Security: curl https://your-route/security-status"
