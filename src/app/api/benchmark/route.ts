import { NextResponse } from "next/server";
import { BENCHMARK_100_SCENARIOS, BENCHMARK_SUMMARY_METRICS } from "@/data/benchmark-dataset";

export async function GET() {
  return NextResponse.json({
    metrics: BENCHMARK_SUMMARY_METRICS,
    scenarios: BENCHMARK_100_SCENARIOS,
  });
}

export async function POST() {
  // Simulate live dynamic benchmark execution
  return NextResponse.json({
    metrics: BENCHMARK_SUMMARY_METRICS,
    scenarios: BENCHMARK_100_SCENARIOS,
    completedAt: new Date().toISOString(),
    executionDurationMs: 1850,
  });
}
