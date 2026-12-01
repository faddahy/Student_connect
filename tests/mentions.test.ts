import { describe, expect, it } from "vitest";
import { isMentionMatch, rankMentions, usernameSimilarity, type MentionPerson } from "../src/lib/mentions";

const people: MentionPerson[] = [
  { id: "1", username: "yagyok", displayName: "Yagyok", followed: true, celeb: true },
  { id: "2", username: "adaeze", displayName: "Ada", followed: true, celeb: false },
  { id: "3", username: "zara", displayName: "Zara", followed: false, celeb: true },
  { id: "4", username: "tunde", displayName: "Tunde", followed: false, celeb: false },
  { id: "5", username: "yagyo", displayName: "Other", followed: false, celeb: false },
];

describe("mention suggestions", () => {
  it("shows a username once the typed text matches at least 70 percent of it", () => {
    expect(usernameSimilarity("yagyo", "yagyok")).toBeGreaterThanOrEqual(0.7);
    expect(isMentionMatch("yagyo", "yagyok")).toBe(true);
    expect(isMentionMatch("agyok", "yagyok")).toBe(true);
    expect(isMentionMatch("zzzz", "yagyok")).toBe(false);
  });

  it("ranks people you follow before celebs, and drops everyone outside that circle", () => {
    const ranked = rankMentions(people, "ya");
    expect(ranked.map((person) => person.username)).toEqual(["yagyok"]);
    const broad = rankMentions(people, "");
    expect(broad.map((person) => person.username)).toEqual(["adaeze", "yagyok", "zara"]);
    expect(broad.some((person) => person.username === "tunde")).toBe(false);
    expect(rankMentions(people, "yagyo").some((person) => person.username === "yagyo")).toBe(false);
  });

  it("still surfaces a 70 percent match that is not a prefix, followed accounts first", () => {
    const ranked = rankMentions(
      [
        { id: "a", username: "yagyok", displayName: "Yagyok", followed: false, celeb: true },
        { id: "b", username: "yagyokx", displayName: "Close", followed: true, celeb: false },
      ],
      "yagyok",
    );
    expect(ranked[0]?.username).toBe("yagyokx");
    expect(ranked.map((person) => person.username)).toContain("yagyok");
  });
});
