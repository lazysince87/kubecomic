# 🐳 KubeComic — Local K8s Comic Delivery Microservice

A Dockerized Node.js API deployed to a local Kubernetes cluster that serves comic chapter metadata. This project simulates a high-traffic content delivery backend for a publishing platform, demonstrating core container orchestration and cloud scalability skills.

## Tech Stack

| Layer           | Technology              |
|----------------|-------------------------|
| Application    | Node.js, Express        |
| Containerization | Docker                |
| Orchestration  | Kubernetes (Minikube)   |
| Monitoring     | Prometheus, Grafana     |

## API Endpoints

| Method | Endpoint            | Description                      |
|--------|---------------------|----------------------------------|
| GET    | `/health`           | Cluster/service health check     |
| GET    | `/api/comics`       | List all comic chapters          |
| GET    | `/api/comics/:id`   | Get a single comic chapter by ID |

## Quick Start

### Prerequisites

- [Node.js](https://nodejs.org/) v20+
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)
- [Minikube](https://minikube.sigs.k8s.io/docs/start/)
- [kubectl](https://kubernetes.io/docs/tasks/tools/)
- [Helm](https://helm.sh/docs/intro/install/)

### 1. Run Locally (without Docker)

```bash
npm install
npm start
# API available at http://localhost:3000
```

### 2. Run with Docker

```bash
# Build the image
docker build -t kubecomic:latest .

# Run the container
docker run -p 3000:3000 kubecomic:latest

# Test it
curl http://localhost:3000/health
curl http://localhost:3000/api/comics
curl http://localhost:3000/api/comics/1
```

### 3. Deploy to Kubernetes (Minikube)

```bash
# Start minikube
minikube start

# Load the local Docker image into minikube
minikube image load kubecomic:latest

# Apply Kubernetes manifests
kubectl apply -f k8s/deployment.yaml
kubectl apply -f k8s/service.yaml

# Check pod status (should show 3 replicas)
kubectl get pods -l app=kubecomic

# Access the service
minikube service kubecomic-service
```

### 4. Monitoring with Prometheus & Grafana

```bash
# Add Helm repository
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update

# Install the kube-prometheus-stack
helm install monitoring prometheus-community/kube-prometheus-stack \
  --namespace monitoring --create-namespace

# Port-forward Grafana to localhost
kubectl port-forward -n monitoring svc/monitoring-grafana 3001:80

# Access Grafana at http://localhost:3001
# Default credentials: admin / prom-operator
```

## Project Structure

```
kubecomic/
├── index.js              # Express API server
├── package.json          # Node.js dependencies
├── Dockerfile            # Container image definition
├── .dockerignore         # Docker build exclusions
├── k8s/
│   ├── deployment.yaml   # K8s Deployment (3 replicas)
│   └── service.yaml      # K8s Service (NodePort)
└── README.md             # This file
```

## Scaling

To scale the deployment to handle more traffic:

```bash
kubectl scale deployment kubecomic --replicas=5
```

## Cleanup

```bash
# Remove Kubernetes resources
kubectl delete -f k8s/
helm uninstall monitoring -n monitoring

# Stop Minikube
minikube stop
```

---

Built as a demonstration of Kubernetes container orchestration and cloud-native application deployment.
