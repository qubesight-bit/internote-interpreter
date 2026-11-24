import { describe, it, expect } from "vitest";
import { buildContext, currentPrefix, dictionarySuggestions, sanitizeRemote, detectLang } from "./predict";

describe("predict", () => {
  it("sends at most 450 preceding characters", () => {
    expect(buildContext("a".repeat(1000), 800)).toHaveLength(450);
  });
  it("suggests medical words from prefix", () => {
    expect(dictionarySuggestions("hyp", "en", "medical")).toContain("hypertension");
  });
  it("prefix only at end of word", () => {
    expect(currentPrefix("the pat", 7)).toBe("pat");
    expect(currentPrefix("patient", 3)).toBe("");
  });
  it("rejects numbers and negations in remote output", () => {
    expect(sanitizeRemote(" 20 mg daily")).toBe("");
    expect(sanitizeRemote(" denies chest pain")).toBe("");
    expect(sanitizeRemote(" no tiene fiebre")).toBe("");
    expect(sanitizeRemote(" the doctor said")).toBe(" the doctor said");
  });
  it("limits remote suggestions to 6 words", () => {
    expect(sanitizeRemote(" a b c d e f g h").trim().split(" ")).toHaveLength(6);
  });
  it("detects spanish", () => {
    expect(detectLang("el paciente tiene dolor de cabeza")).toBe("es");
  });
});
