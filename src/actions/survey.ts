import { ActionError, defineAction } from "astro:actions";
import type { Questions, Surveys } from "../models/schemas";

import { createPB } from "../data";
import { getSurveyWindow } from "../data/settings";
import { isSurveyOpen } from "../data/surveyWindow";
import { verifyTurnstile } from "../data/turnstile";
import { z } from "astro/zod";

// ── Helpers ────────────────────────────────────────────────────

/** The survey must exist and not be submitted yet; stops double submits and deleting finished surveys */
async function assertPending(pb: ReturnType<typeof createPB>, surveyId: string) {
  const survey = await pb
    .collection("surveys")
    .getOne<Surveys>(surveyId, { fields: "id,completed" })
    .catch((e) => {
      if (e?.status === 404) return null;
      throw e;
    });
  if (!survey) {
    throw new ActionError({ code: "NOT_FOUND", message: "Survey session not found." });
  }
  if (survey.completed) {
    throw new ActionError({ code: "CONFLICT", message: "This survey was already submitted." });
  }
}

/** Rejects requests that didn't pass the Turnstile check, so scripts can't write answers or emails */
async function assertHuman(token: string, request: Request) {
  const ok = await verifyTurnstile(token, request.headers.get("cf-connecting-ip"));
  if (!ok) {
    throw new ActionError({ code: "FORBIDDEN", message: "We couldn't verify you're human. Please try again." });
  }
}

async function assertOpen() {
  if (!isSurveyOpen(await getSurveyWindow())) {
    throw new ActionError({ code: "FORBIDDEN", message: "The survey is closed." });
  }
}

function pbError(e: unknown, fallback: string): never {
  const msg = e instanceof Error ? e.message : fallback;
  throw new ActionError({ code: "INTERNAL_SERVER_ERROR", message: msg });
}

// ── Actions ────────────────────────────────────────────────────

export const server = {
  /**
   * Fetch the latest active survey.
   */
  getSurvey: defineAction({
    handler: async () => {
      try {
        const pb = createPB();

        const result = await pb
          .collection("surveys")
          .getList<Surveys>(1, 1, { sort: "-created" });

        if (!result.items.length) {
          throw new ActionError({
            code: "NOT_FOUND",
            message: "No active survey found.",
          });
        }

        const survey = result.items[0];
        return {
          id: survey.id,
          created: survey.created,
          updated: survey.updated,
        };
      } catch (e) {
        if (e instanceof ActionError) throw e;
        pbError(e, "Failed to fetch survey.");
      }
    },
  }),

  createSurvey: defineAction({
    handler: async () => {
      await assertOpen();
      try {
        const pb = createPB();
        const survey = await pb.collection("surveys").create<Surveys>();

        return {
          id: survey.id,
          created: survey.created,
          updated: survey.updated,
        };
      } catch (e) {
        if (e instanceof ActionError) throw e;
        pbError(e, "Failed to create survey.");
      }
    },
  }),

  /**
   * Fetch all questions for a survey, expanded with their category.
   */
  getQuestions: defineAction({
    input: z.object({
      surveyId: z.string(),
    }),
    handler: async ({ surveyId: _surveyId }) => {
      // surveyId is accepted for future filtering; currently questions are global
      try {
        const pb = createPB();
        const items = await pb
          .collection("questions")
          .getFullList<
            Questions & { expand?: { field?: { id: string; name: string } } }
          >({
            expand: "field",
            sort: "created",
          });

        return items.map((q) => ({
          id: q.id,
          text: q.text ?? "",
          type: q.type ?? "open",
          options: q.options ?? "[]",
          field: q.field ?? null,
          // PocketBase returns 0 for an empty number field; 0 means "no limit", not "pick none"
          maxSelection: q.maxSelection || null,
          categoryName: q.expand?.field?.name ?? null,
          optional: q.optional ?? false
        }));
      } catch (e) {
        pbError(e, "Failed to fetch questions.");
      }
    },
  }),

  /**
   * Submit all answers for a completed survey.
   * Receives an array of { questionId, answer } and persists one
   * surveyAnswers record per question.
   */
  submitAnswers: defineAction({
    input: z.object({
      surveyId: z.string(),
      answers: z
        .array(
          z.object({
            questionId: z.string(),
            /** Plain string for open/single/yesNo, JSON-serialized array for multiple. Matches the PocketBase field max */
            answer: z.string().max(500),
          }),
        )
        .min(1),
      turnstileToken: z.string().min(1).max(2048),
    }),
    handler: async ({ surveyId, answers, turnstileToken }, context) => {
      await assertOpen();
      await assertHuman(turnstileToken, context.request);
      try {
        const pb = createPB();
        await assertPending(pb, surveyId);
        const batch = pb.createBatch();
        for (const { questionId, answer } of answers) {
          batch.collection("surveyAnswers").create({
            surveyId,
            questionId,
            answer,
          });
        }
        batch.collection("surveys").update(surveyId, { completed: true });
        await batch.send();
        return { success: true, surveyId };
      } catch (e) {
        if (e instanceof ActionError) throw e;
        pbError(e, "Failed to submit answers.");
      }
    },
  }),

  /**
   * Cancel a survey: deletes all its answers then the survey record itself.
   */
  cancelSurvey: defineAction({
    input: z.object({
      surveyId: z.string(),
    }),
    handler: async ({ surveyId }) => {
      try {
        const pb = createPB();
        await assertPending(pb, surveyId);
        await pb.collection("surveys").delete(surveyId);

        return { success: true };
      } catch (e) {
        if (e instanceof ActionError) throw e;
        pbError(e, "Failed to cancel survey.");
      }
    },
  }),

  /**
   * Optional email to receive the results. Stored in its own collection with no link to any survey or answer.
   */
  subscribeToResults: defineAction({
    input: z.object({
      email: z.email().max(254),
      turnstileToken: z.string().min(1).max(2048),
    }),
    handler: async ({ email, turnstileToken }, context) => {
      await assertHuman(turnstileToken, context.request);
      try {
        const pb = createPB();
        await pb.collection("resultsSubscribers").create({ email: email.trim().toLowerCase() });
      } catch (e) {
        // Already on the list: answer like a new signup so the form can't be used to check who subscribed
        const err = e as { response?: { data?: { email?: { code?: string } } } };
        if (err.response?.data?.email?.code !== "validation_not_unique") {
          pbError(e, "Failed to save your email.");
        }
      }
      return { success: true };
    },
  }),
};
