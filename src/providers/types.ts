export interface AIRequest {
  maxOutputTokens?: number;
  purpose?: 'classification' | 'synthesis' | 'review';
  attachedRecords?: number;
  onValidation?: (outcome:"removed optional link"|"withheld link")=>void;
  onIncomplete?: () => void;
  system: string;
  messages: { role: "user" | "assistant"; text: string }[];
}

export interface AIProvider {
  generateResponse(request: AIRequest): Promise<string>;
}

/** A short, owner-visible message that never contains an upstream response body. */
export class ProviderError extends Error {}
export class TemporaryModelError extends ProviderError {}
