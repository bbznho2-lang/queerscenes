import { describe, expect, it } from "vitest";
import {
  CANCELLATION_REASONS,
  getCancellationReasonLabels,
  validateCancellationSurvey,
} from "./cancellation-survey";

describe("cancellation survey", () => {
  it("offers all nine requested reasons", () => {
    expect(CANCELLATION_REASONS.map((reason) => reason.label)).toEqual([
      "The subscription price is too high.",
      "I don't use the platform often enough.",
      "There aren't enough series and movies I'm interested in.",
      "There are too few content updates.",
      "I'm having problems with subtitles or translations.",
      "I'm having technical or playback problems.",
      "I've already watched the content I was interested in.",
      "I'm going through financial difficulties.",
      "Another reason (tell us which).",
    ]);
  });

  it("accepts multiple selected reasons", () => {
    expect(validateCancellationSurvey(["price_too_high", "few_updates"], "")).toBeNull();
  });

  it("requires at least one selected reason", () => {
    expect(validateCancellationSurvey([], "")).toBe("Select at least one option.");
  });

  it("requires details when another reason is selected", () => {
    expect(validateCancellationSurvey(["other"], "   ")).toBe("Tell us the other reason.");
    expect(validateCancellationSurvey(["other"], "Moving abroad")).toBeNull();
  });

  it("turns saved reason IDs into readable admin labels", () => {
    expect(getCancellationReasonLabels(["price_too_high", "technical_issues"])).toEqual([
      "The subscription price is too high.",
      "I'm having technical or playback problems.",
    ]);
  });
});
