#!/bin/bash
# ─── KubeComic Load Test ─────────────────────────────
# Blasts the API with concurrent requests to stress-test
# the cluster and trigger the HorizontalPodAutoscaler.
#
# Usage: ./loadtest.sh [URL] [TOTAL_REQUESTS] [CONCURRENCY]
# Example: ./loadtest.sh http://127.0.0.1:55860 1000 50

URL="${1:-http://127.0.0.1:55860}"
TOTAL="${2:-500}"
CONCURRENCY="${3:-20}"

echo "╔══════════════════════════════════════════╗"
echo "║       KubeComic Load Test                ║"
echo "╠══════════════════════════════════════════╣"
echo "║  Target:      $URL"
echo "║  Requests:    $TOTAL"
echo "║  Concurrency: $CONCURRENCY"
echo "╚══════════════════════════════════════════╝"
echo ""

# Check if the API is reachable
echo "🔍 Checking API health..."
HEALTH=$(curl -s -o /dev/null -w "%{http_code}" "$URL/health")
if [ "$HEALTH" != "200" ]; then
  echo "❌ API is not reachable at $URL (got HTTP $HEALTH)"
  exit 1
fi
echo "✅ API is healthy!"
echo ""

# Check if 'hey' is installed, otherwise fall back to curl
if command -v hey &> /dev/null; then
  echo "🚀 Running load test with 'hey'..."
  echo ""

  echo "── GET /health ──"
  hey -n "$TOTAL" -c "$CONCURRENCY" "$URL/health"
  echo ""

  echo "── GET /api/comics ──"
  hey -n "$TOTAL" -c "$CONCURRENCY" "$URL/api/comics"
  echo ""

  echo "── GET /api/comics (mixed IDs) ──"
  hey -n "$TOTAL" -c "$CONCURRENCY" "$URL/api/comics"

else
  echo "ℹ️  'hey' not found. Install it for better results:"
  echo "   brew install hey"
  echo ""
  echo "🚀 Running load test with curl (slower)..."
  echo ""

  SUCCESS=0
  FAIL=0
  START=$(date +%s)

  for i in $(seq 1 "$TOTAL"); do
    HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" "$URL/api/comics" &)

    # Limit concurrency
    if (( i % CONCURRENCY == 0 )); then
      wait
    fi

    if (( i % 50 == 0 )); then
      echo "   Sent $i / $TOTAL requests..."
    fi
  done
  wait

  END=$(date +%s)
  DURATION=$((END - START))

  echo ""
  echo "✅ Load test complete!"
  echo "   Total requests: $TOTAL"
  echo "   Duration: ${DURATION}s"
  echo "   Approx RPS: $(( TOTAL / (DURATION > 0 ? DURATION : 1) ))"
fi

echo ""
echo "─────────────────────────────────────────"
echo "📊 Watch Grafana at http://localhost:3001"
echo "📦 Watch pods:  kubectl get pods -w"
echo "📈 Watch HPA:   kubectl get hpa -w"
echo "─────────────────────────────────────────"
