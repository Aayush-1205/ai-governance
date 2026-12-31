const SPECIAL: Record<string, string> = {
  LLM: "LLM",
  MULTIMODAL_GENAI: "Multimodal generative AI",
  RAG_SYSTEM: "RAG system",
  PREDICTIVE_ML: "Predictive ML",
  SPEECH_NLP: "Speech and NLP",
  RPA_HYBRID: "RPA hybrid",
  HUMAN_IN_THE_LOOP: "Human in the loop",
  HUMAN_ON_THE_LOOP: "Human on the loop",
  HUMAN_OUT_OF_THE_LOOP: "Human out of the loop",
};

// "NEEDS_REASSESSMENT" becomes "Needs reassessment".
export function label(value: string) {
  if (SPECIAL[value]) return SPECIAL[value];
  const words = value.toLowerCase().replaceAll("_", " ");
  return words[0].toUpperCase() + words.slice(1);
}

// Fixed locale and zone so server and browser render the same text.
const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });
const dateTime = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export const formatDate = (value: Date | string | null) =>
  value ? date.format(new Date(value)) : "Not set";

export const formatDateTime = (value: Date | string) => `${dateTime.format(new Date(value))} UTC`;
