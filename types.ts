
export enum MessageRole {
  USER = 'user',
  MODEL = 'model',
}

export interface GroundingSource {
  uri: string;
  title: string;
}

export interface ChatMessage {
  role: MessageRole;
  content: string;
  sources?: GroundingSource[];
}
