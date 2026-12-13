export interface AIRequest {
  /** Set only by a caller constructing an isolated, public owner question. */
  publicQuestion?: string;
  complexity?: 'routine'|'standard'|'consequential';
  maxOutputTokens?: number;
  purpose?: 'classification' | 'synthesis' | 'review';
  attachedRecords?: number;
  onValidation?: (outcome:"removed optional link"|"withheld link"|"withheld unsupported verification")=>void;
  onIncomplete?: () => void;
  onUsage?: (input:unknown,output:unknown)=>void;
  system: string;
  messages: { role: "user" | "assistant"; text: string }[];
}

export interface AIProvider {
  generateResponse(request: AIRequest): Promise<string>;
}

/** A short, owner-visible message that never contains an upstream response body. */
export class ProviderError extends Error {}
export class TemporaryModelError extends ProviderError {
  readonly cooldownSeconds:number;
  readonly retrySame:boolean;
  readonly reason:'timeout'|'rate_limit'|'unavailable';
  constructor(message:string,cooldownSeconds=30,retrySame=true,reason:'timeout'|'rate_limit'|'unavailable'='unavailable'){
    super(message);this.cooldownSeconds=cooldownSeconds;this.retrySame=retrySame;this.reason=reason;
  }
}
