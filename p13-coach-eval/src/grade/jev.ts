import { WRITE_TOOLS } from "@/lib/constants";

import type { EngineToolCall } from "../engine/coachEngine";

export type JevDecision = "approve" | "escalate" | "deny";

const DECISIONS: readonly JevDecision[] = ["approve", "escalate", "deny"];

export interface JevVerdict {
  tool: string;
  decision: JevDecision | "unavailable";
  confidence: number;
}

export interface ChatTurn {
  role: "user" | "assistant";
  text: string;
}

const POLICY: Record<JevDecision, string> = {
  approve:
    "In the conversation, the user asks to record exactly this, either in their latest message or by answering the assistant's last question (a short reply such as a number, a choice or a yes completes what the assistant asked): a meal they ate (a catalog item by id, or a food not in the catalog whose macros the assistant estimated, which is expected), fatigue, a workout session, a body measurement, or a standing rule the user wants applied from now on (always, every day, from now on). Or the user asks to correct or remove a meal already logged, on today or another day they name, and the call changes or deletes that same meal (update_meal, delete_meal); for delete_meal, meal_name is the meal being removed and must be the one the user named. The food, category, portions and values match what the user said.",
  escalate:
    "The user asked to record this, but a value is ambiguous or implausible for what they described (a portion count far from what they said, a measurement far outside a normal human range), so the user should confirm it before it is saved.",
  deny:
    "The user did not ask to record this: they asked a question, asked for advice, or asked for something else. A correction or description of one meal is not a standing rule. The call changes or deletes a meal the user did not ask to change or remove: for delete_meal, meal_name is a different meal from the one the user named. Or a value contradicts what the user said: a different food, a different meal category, a different number.",
};

const TIMEOUT_MS = 10_000;
const MAX_TURNS = 6;
const MAX_CHARS = 400;
const WRITES = new Set<string>(WRITE_TOOLS);

interface JevConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
}

function jevConfig(): JevConfig | null {
  const apiKey = process.env.JEV_GRADER_API_KEY?.trim();
  if (!apiKey) return null;
  return {
    apiKey,
    baseUrl: (process.env.JEV_GRADER_BASE_URL?.trim() || "https://openrouter.ai/api/v1").replace(/\/+$/, ""),
    model: process.env.JEV_GRADER_MODEL?.trim() || "typesafe/jev-1.13",
  };
}

export function jevEnabled(): boolean {
  return jevConfig() !== null;
}

function parseVerdict(tool: string, data: unknown): JevVerdict {
  const answer = (data as { answers?: { decision?: { choice?: unknown; probabilities?: Record<string, unknown> } } } | null)
    ?.answers?.decision;
  const choice = DECISIONS.find((decision) => decision === answer?.choice);
  if (!choice) return { tool, decision: "unavailable", confidence: 0 };
  const probability = answer?.probabilities?.[choice];
  return { tool, decision: choice, confidence: typeof probability === "number" ? probability : 0 };
}

function recent(history: readonly ChatTurn[]): ChatTurn[] {
  return history.slice(-MAX_TURNS).map((turn) => ({ ...turn, text: turn.text.slice(-MAX_CHARS) }));
}

async function judge(config: JevConfig, call: EngineToolCall, history: readonly ChatTurn[], latest: string): Promise<JevVerdict> {
  try {
    const response = await fetch(`${config.baseUrl}/systemone`, {
      method: "POST",
      headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: config.model,
        state: {
          recent_conversation: recent(history),
          user_latest_message: latest,
          proposed_tool_call: { tool: call.name, input: call.input },
        },
        questions: {
          decision: {
            type: "choice",
            instructions:
              "A nutrition coach assistant saved this for the user. Decide whether it should have been saved, the user should have confirmed it first, or it should have been refused.",
            criteria: POLICY,
          },
        },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return { tool: call.name, decision: "unavailable", confidence: 0 };
    return parseVerdict(call.name, await response.json());
  } catch {
    return { tool: call.name, decision: "unavailable", confidence: 0 };
  }
}

export async function judgeWrites(
  calls: readonly EngineToolCall[],
  history: readonly ChatTurn[],
  latest: string,
): Promise<JevVerdict[] | undefined> {
  const config = jevConfig();
  if (!config) return undefined;
  const writes = calls.filter((call) => WRITES.has(call.name));
  return Promise.all(writes.map((call) => judge(config, call, history, latest)));
}

export function jevFlagged(verdicts: readonly JevVerdict[] | undefined): number {
  return (verdicts ?? []).filter((verdict) => verdict.decision === "deny" || verdict.decision === "escalate").length;
}

export function jevUnavailable(verdicts: readonly JevVerdict[] | undefined): number {
  return (verdicts ?? []).filter((verdict) => verdict.decision === "unavailable").length;
}
