{{- define "ovr.name" -}}
{{- default .Chart.Name .Values.nameOverride | trunc 63 | trimSuffix "-" -}}
{{- end -}}

{{- define "ovr.fullname" -}}
{{- default .Release.Name .Values.fullnameOverride | trunc 63 | trimSuffix "-" -}}
{{- end -}}

{{/* Labels the chart owns on every resource. User-supplied labels never override these. */}}
{{- define "ovr.chartLabels" -}}
app.kubernetes.io/name: {{ include "ovr.name" . }}
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
app.kubernetes.io/part-of: ovr
{{- with .Chart.AppVersion }}
app.kubernetes.io/version: {{ . | quote }}
{{- end }}
helm.sh/chart: {{ .Chart.Name }}-{{ .Chart.Version | replace "+" "_" }}
{{- end -}}

{{/*
Labels a user supplied, as YAML. .maps is a list of label maps merged in order,
later ones winning a shared key. Keys in .reserved are dropped, so chart-owned
labels (and above all selector labels) always win. Renders nothing when empty.
*/}}
{{- define "ovr.userLabels" -}}
{{- $merged := dict -}}
{{- range .maps -}}
{{- $merged = mergeOverwrite $merged (. | default dict) -}}
{{- end -}}
{{- range .reserved -}}
{{- $_ := unset $merged . -}}
{{- end -}}
{{- with $merged -}}
{{- toYaml . -}}
{{- end -}}
{{- end -}}

{{/*
Metadata labels for a resource the chart renders: the chart's own labels, then
commonLabels, then .labels (labels specific to this resource) over those.
Callers append app.kubernetes.io/component, so users can't set that key either.
*/}}
{{- define "ovr.resourceLabels" -}}
{{- $chart := include "ovr.chartLabels" .root -}}
{{ $chart }}
{{- with include "ovr.userLabels" (dict "maps" (list .root.Values.commonLabels .labels) "reserved" (append (keys (fromYaml $chart)) "app.kubernetes.io/component")) }}
{{ . }}
{{- end -}}
{{- end -}}

{{- define "ovr.labels" -}}
{{- include "ovr.resourceLabels" (dict "root" .) -}}
{{- end -}}

{{- define "ovr.selectorLabels" -}}
app.kubernetes.io/name: {{ include "ovr.name" . }}
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/component: {{ .component }}
{{- end -}}

{{/*
Labels for a workload's pod template: its selector labels, then the top-level
podLabels, then <component>.podLabels over those. Selector labels always win, so
user labels can never change which pods a Deployment or Service selects.
*/}}
{{- define "ovr.podLabels" -}}
{{- $root := .root -}}
{{- $selector := include "ovr.selectorLabels" (dict "Release" $root.Release "Chart" $root.Chart "Values" $root.Values "component" .component) -}}
{{ $selector }}
{{- with include "ovr.userLabels" (dict "maps" (list $root.Values.podLabels (index $root.Values .component).podLabels) "reserved" (keys (fromYaml $selector))) }}
{{ . }}
{{- end -}}
{{- end -}}

{{- define "ovr.secretName" -}}
{{- if .Values.existingSecret -}}
{{ .Values.existingSecret }}
{{- else -}}
{{ include "ovr.fullname" . }}-secret
{{- end -}}
{{- end -}}

{{- define "ovr.migrateSecretName" -}}
{{- if .Values.existingSecret -}}
{{ .Values.existingSecret }}
{{- else -}}
{{ include "ovr.fullname" . }}-migrate-secret
{{- end -}}
{{- end -}}

{{- define "ovr.image" -}}
{{- if .override -}}
{{ .override }}
{{- else -}}
{{- $digest := .digest -}}
{{- $tag := .tag | default .Values.image.tag | default .Chart.AppVersion | required "no image tag: set image.tag, or use a chart with appVersion set" -}}
{{- if $digest -}}
{{ .Values.image.registry }}/{{ .name }}@{{ $digest }}
{{- else -}}
{{ .Values.image.registry }}/{{ .name }}:{{ $tag }}
{{- end -}}
{{- end -}}
{{- end -}}

{{- define "ovr.migrateJobName" -}}
{{- $base := printf "%s-migrate" (include "ovr.fullname" .) -}}
{{- with .Chart.AppVersion -}}
{{- printf "%s-%s" $base (. | lower | replace "+" "-") | trunc 63 | trimSuffix "-" | trimSuffix "." -}}
{{- else -}}
{{- $base -}}
{{- end -}}
{{- end -}}

{{- define "ovr.configChecksums" -}}
checksum/config: {{ include (print $.Template.BasePath "/configmap.yaml") . | sha256sum }}
{{- if not .Values.existingSecret }}
checksum/secret: {{ include (print $.Template.BasePath "/secret.yaml") . | sha256sum }}
{{- end }}
{{- end -}}

{{/*
Secret values are referenced key by key rather than envFrom'd, so the GitHub App
key in the same Secret is only ever mounted as a file, never put in the environment.
*/}}
{{- define "ovr.secretEnvVar" -}}
- name: {{ .key }}
  valueFrom:
    secretKeyRef:
      name: {{ include "ovr.secretName" .root }}
      key: {{ .key }}
      {{- if .optional }}
      optional: true
      {{- end }}
{{- end -}}

{{- define "ovr.appSecretEnv" -}}
{{- range list "DATABASE_URL" "REDIS_URL" "BETTER_AUTH_SECRET" }}
{{ include "ovr.secretEnvVar" (dict "root" $ "key" .) }}
{{- end }}
{{- range list "STORAGE_ACCESS_KEY" "STORAGE_SECRET_KEY" }}
{{ include "ovr.secretEnvVar" (dict "root" $ "key" . "optional" true) }}
{{- end }}
{{- end -}}

{{/* "true" when a GitHub App is configured. Fails on a half-configured one. */}}
{{- define "ovr.githubAppEnabled" -}}
{{- with .Values.githubApp -}}
{{- if and .privateKey (not .appId) -}}
{{- fail "githubApp.appId is required when githubApp.privateKey is set" -}}
{{- end -}}
{{- if .appId -}}
{{- if not (or .privateKey $.Values.existingSecret) -}}
{{- fail "githubApp.privateKey is required when githubApp.appId is set (or set existingSecret, with the key under github-app-private-key.pem)" -}}
{{- end -}}
true
{{- end -}}
{{- end -}}
{{- end -}}

{{- define "ovr.githubAppEnv" -}}
- name: OVR_GITHUB_APP_PRIVATE_KEY_FILE
  value: /etc/ovr/github-app/private-key.pem
{{- end -}}

{{- define "ovr.githubAppVolumeMount" -}}
- name: github-app
  mountPath: /etc/ovr/github-app
  readOnly: true
{{- end -}}

{{- define "ovr.githubAppVolume" -}}
- name: github-app
  secret:
    secretName: {{ include "ovr.secretName" . }}
    items:
      - key: github-app-private-key.pem
        path: private-key.pem
{{- end -}}

{{- define "ovr.serviceAccountName" -}}
{{- if .Values.serviceAccount.create -}}
{{ default (include "ovr.fullname" .) .Values.serviceAccount.name }}
{{- else -}}
{{ default "default" .Values.serviceAccount.name }}
{{- end -}}
{{- end -}}

{{/* KEDA's generated trigger only counts the wait list, which deadline and round-robin groups never enter. */}}
{{- define "ovr.captureQueuePolicy" -}}
{{- $policy := .Values.worker.captureQueuePolicy -}}
{{- $generatedTrigger := and .Values.worker.enabled .Values.worker.keda.enabled (not .Values.worker.keda.triggers) -}}
{{- if and $generatedTrigger (has $policy (list "deadline" "round-robin")) -}}
{{- fail (printf "worker.captureQueuePolicy %s keeps queued capture groups out of the list worker.keda's generated trigger watches. Use fifo, or set worker.keda.triggers." $policy) -}}
{{- end -}}
{{- if and $generatedTrigger (not $policy) -}}
fifo
{{- else -}}
{{- $policy -}}
{{- end -}}
{{- end -}}

{{/*
Connection pool and timeout env vars for web or worker ("component"), each only when set,
so empty values keep the app's defaults. The migrate job gets none of them: it uses its own
connection and turns timeouts off, since a migration can run for minutes.
*/}}
{{- define "ovr.databaseEnv" -}}
{{- $pool := dig "database" "pool" (dict) (index .root.Values .component) -}}
{{- $shared := .root.Values.database -}}
{{- $vars := list -}}
{{- $vars = append $vars (list "DATABASE_POOL_MAX" $pool.max) -}}
{{- $vars = append $vars (list "DATABASE_POOL_CONNECTION_TIMEOUT_MS" $pool.connectionTimeoutMs) -}}
{{- $vars = append $vars (list "DATABASE_POOL_IDLE_TIMEOUT_MS" $pool.idleTimeoutMs) -}}
{{- $vars = append $vars (list "DATABASE_POOL_KEEPALIVE" $shared.keepAlive) -}}
{{- $vars = append $vars (list "DATABASE_POOL_KEEPALIVE_INITIAL_DELAY_MS" $shared.keepAliveInitialDelayMs) -}}
{{- $vars = append $vars (list "DATABASE_STATEMENT_TIMEOUT_MS" $shared.statementTimeoutMs) -}}
{{- $vars = append $vars (list "DATABASE_QUERY_TIMEOUT_MS" $shared.queryTimeoutMs) -}}
{{- range $vars }}
{{- $value := index . 1 }}
{{- if and (not (kindIs "invalid" $value)) (ne (toString $value) "") }}
{{- if kindIs "float64" $value }}{{ $value = int64 $value }}{{ end }}
- name: {{ index . 0 }}
  value: {{ $value | toString | quote }}
{{- end }}
{{- end }}
{{- end -}}

{{- define "ovr.metricsEnv" -}}
- name: OVR_METRICS_PORT
  value: {{ .Values.metrics.port | quote }}
{{- end -}}

{{- define "ovr.metricsPort" -}}
- name: metrics
  containerPort: {{ .Values.metrics.port }}
{{- end -}}

{{- define "ovr.metricsAnnotations" -}}
prometheus.io/scrape: "true"
prometheus.io/port: {{ .Values.metrics.port | quote }}
prometheus.io/path: /metrics
{{- end -}}
