# Monitoring with Prometheus & Grafana (Helm)

This guide explains how to deploy **Prometheus** and **Grafana** on a Kubernetes cluster (EKS, kubeadm, Docker Desktop, ...) using the **kube-prometheus-stack** Helm chart.

The chart installs, in one release:

- Prometheus (metrics collection and storage)
- Grafana (dashboards, with Prometheus pre-configured as a data source)
- Alertmanager
- Node Exporter (host metrics)
- kube-state-metrics (Kubernetes object metrics)
- Ready-made Kubernetes dashboards and alert rules

---

## Table of Contents

- [Monitoring with Prometheus \& Grafana (Helm)](#monitoring-with-prometheus--grafana-helm)
  - [Table of Contents](#table-of-contents)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
    - [1. Add the Helm repository](#1-add-the-helm-repository)
    - [2. Create a namespace](#2-create-a-namespace)
    - [3. Install the chart](#3-install-the-chart)
    - [4. Check that the pods are running](#4-check-that-the-pods-are-running)
  - [Accessing Grafana and Prometheus](#accessing-grafana-and-prometheus)
    - [Option A: Port-forward (recommended for local access)](#option-a-port-forward-recommended-for-local-access)
      - [Run the port-forwards in the background](#run-the-port-forwards-in-the-background)
    - [Grafana credentials](#grafana-credentials)
    - [Option B: LoadBalancer (public access on EKS)](#option-b-loadbalancer-public-access-on-eks)
  - [Custom configuration (values.yaml)](#custom-configuration-valuesyaml)
  - [Verifying the dashboards](#verifying-the-dashboards)
  - [EKS notes](#eks-notes)
  - [Upgrade and uninstall](#upgrade-and-uninstall)
  - [Troubleshooting](#troubleshooting)
  - [Alternative: separate charts](#alternative-separate-charts)
  - [References](#references)

---

## Prerequisites

- A running Kubernetes cluster
- `kubectl` configured to talk to the cluster
- `helm` v3 or later

Check your setup:

```powershell
kubectl get nodes
helm version
```

For **EKS**, update your kubeconfig first:

```powershell
aws eks update-kubeconfig --region <region> --name <cluster-name>
```

> Commands below are written for PowerShell. On Linux/macOS, the `helm` and `kubectl` commands are identical; only the password-decoding command in the Grafana section differs (see the note there).

---

## Installation

### 1. Add the Helm repository

```powershell
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update
```

### 2. Create a namespace

```powershell
kubectl create namespace monitoring
```

### 3. Install the chart

Default installation:

```powershell
helm install monitoring prometheus-community/kube-prometheus-stack -n monitoring
```

Or with a custom values file (see [Custom configuration](#custom-configuration-valuesyaml)):

```powershell
helm install monitoring prometheus-community/kube-prometheus-stack -n monitoring -f values.yaml
```

### 4. Check that the pods are running

This can take 2-3 minutes.

```powershell
kubectl get pods -n monitoring
```

All pods should reach the `Running` state.

---

## Accessing Grafana and Prometheus

### Option A: Port-forward (recommended for local access)
 
Run each command in its own terminal:
 
```powershell
# Grafana -> http://localhost:3000
kubectl port-forward svc/monitoring-grafana 3000:80 -n monitoring
 
# Prometheus -> http://localhost:9090
kubectl port-forward svc/monitoring-kube-prometheus-prometheus 9090:9090 -n monitoring
```
 
#### Run the port-forwards in the background
 
**PowerShell: hidden background processes (survive until you stop them or reboot)**
 
```powershell
# Grafana -> http://localhost:3000
$grafana = Start-Process kubectl -ArgumentList "port-forward","svc/monitoring-grafana","3000:80","-n","monitoring" -WindowStyle Hidden -PassThru
 
# Prometheus -> http://localhost:9090
$prom = Start-Process kubectl -ArgumentList "port-forward","svc/monitoring-kube-prometheus-prometheus","9090:9090","-n","monitoring" -WindowStyle Hidden -PassThru
```
 
Check that they are running:
 
```powershell
Get-Process -Id $grafana.Id, $prom.Id
```
 
Stop them:
 
```powershell
Stop-Process -Id $grafana.Id, $prom.Id
```
 
If you closed the terminal and lost the variables, find and stop all port-forwards (this stops **every** `kubectl` process):
 
```powershell
Get-Process kubectl | Stop-Process
```
 
**PowerShell: background jobs (stop when the PowerShell session is closed)**
 
```powershell
Start-Job -Name grafana -ScriptBlock { kubectl port-forward svc/monitoring-grafana 3000:80 -n monitoring }
Start-Job -Name prometheus -ScriptBlock { kubectl port-forward svc/monitoring-kube-prometheus-prometheus 9090:9090 -n monitoring }
 
Get-Job                     # list jobs
Stop-Job grafana, prometheus
Remove-Job grafana, prometheus
```
 
**Linux/macOS**
 
```bash
nohup kubectl port-forward svc/monitoring-grafana 3000:80 -n monitoring > grafana-pf.log 2>&1 &
nohup kubectl port-forward svc/monitoring-kube-prometheus-prometheus 9090:9090 -n monitoring > prometheus-pf.log 2>&1 &
 
# Stop them
pkill -f "kubectl port-forward"
```
 
> A port-forward drops if the pod restarts or the connection breaks. If `localhost:3000` stops responding, stop the process and start it again.
 
### Grafana credentials
 
- **Username:** `admin`
- **Password:** generated by the chart (unless you set `grafana.adminPassword`)
Retrieve the password (PowerShell):
 
```powershell
$p = kubectl get secret monitoring-grafana -n monitoring -o jsonpath="{.data.admin-password}"
[System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String($p))
```
 
On Linux/macOS:
 
```bash
kubectl get secret monitoring-grafana -n monitoring -o jsonpath="{.data.admin-password}" | base64 -d
```
 
### Option B: LoadBalancer (public access on EKS)

Set `grafana.service.type: LoadBalancer` in your `values.yaml` (see below), then get the public address:

```powershell
kubectl get svc monitoring-grafana -n monitoring
```

Use the value shown in the `EXTERNAL-IP` column.

> **Security:** a LoadBalancer exposes Grafana to the internet. Restrict access with a security group or `loadBalancerSourceRanges`, or use an Ingress with authentication.

---

## Custom configuration (values.yaml)

Example `values.yaml` with a fixed Grafana password, a public LoadBalancer, and persistent storage for Prometheus:

```yaml
grafana:
  adminPassword: "ChangeMe-Strong-Pass1"
  service:
    type: LoadBalancer

prometheus:
  prometheusSpec:
    retention: 7d
    storageSpec:
      volumeClaimTemplate:
        spec:
          storageClassName: gp2
          accessModes: ["ReadWriteOnce"]
          resources:
            requests:
              storage: 20Gi
```

Apply it:

```powershell
helm upgrade --install monitoring prometheus-community/kube-prometheus-stack -n monitoring -f values.yaml
```

> Do not commit real passwords to Git. Use a Kubernetes Secret or an external secrets manager for production.

---

## Verifying the dashboards

Prometheus is already registered as a Grafana data source. In Grafana, open **Dashboards** and look for:

- `Kubernetes / Compute Resources / Cluster`
- `Kubernetes / Compute Resources / Namespace (Pods)`
- `Node Exporter / Nodes`

In the Prometheus UI, go to **Status -> Targets** and confirm that targets are **UP**.

---

## EKS notes

- **Persistent volumes:** the `storageSpec` above requires the **Amazon EBS CSI driver** add-on. Without it, the Prometheus pod stays in `Pending`. For a quick lab, you can remove `storageSpec` to use ephemeral storage (metrics are lost when the pod restarts).
- **Node size:** the stack is fairly resource-hungry. A single small worker node (e.g. `t3.small`) may run out of CPU/memory. `t3.medium` or larger is more comfortable.
- If pods are stuck in `Pending`, inspect them:

  ```powershell
  kubectl describe pod <pod-name> -n monitoring
  ```

---

## Upgrade and uninstall

List releases:

```powershell
helm list -n monitoring
```

Upgrade:

```powershell
helm repo update
helm upgrade monitoring prometheus-community/kube-prometheus-stack -n monitoring -f values.yaml
```

Uninstall:

```powershell
helm uninstall monitoring -n monitoring
```

Uninstalling does **not** remove the CRDs. To delete them as well:

```powershell
kubectl get crd | findstr monitoring.coreos.com
kubectl delete crd <crd-name>
```

Delete the namespace if you no longer need it:

```powershell
kubectl delete namespace monitoring
```

---

## Troubleshooting

| Symptom | What to check |
|---|---|
| Pods stuck in `Pending` | `kubectl describe pod <pod> -n monitoring` (insufficient resources, or no PersistentVolume provisioner / EBS CSI driver) |
| Grafana unreachable | Is the port-forward still running? For LoadBalancer, check the security group and `kubectl get svc -n monitoring` |
| Targets `DOWN` in Prometheus | Check pod status and logs: `kubectl logs <pod> -n monitoring` |
| Forgot Grafana password | Retrieve it from the `monitoring-grafana` secret (see above) |
| Helm install fails with CRD errors | Remove leftover CRDs from a previous install, then retry |

---

## Alternative: separate charts

If you prefer to install Prometheus and Grafana independently:

```powershell
helm repo add grafana https://grafana.github.io/helm-charts
helm install prometheus prometheus-community/prometheus -n monitoring
helm install grafana grafana/grafana -n monitoring
```

Then add `http://prometheus-server.monitoring.svc.cluster.local` as a Prometheus data source in Grafana. You will not get the pre-built Kubernetes dashboards, so `kube-prometheus-stack` is usually the better choice.

---

## References

- [kube-prometheus-stack chart](https://github.com/prometheus-community/helm-charts/tree/main/charts/kube-prometheus-stack)
- [Prometheus documentation](https://prometheus.io/docs/)
- [Grafana documentation](https://grafana.com/docs/)