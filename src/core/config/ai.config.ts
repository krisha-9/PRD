import { registerAs } from '@nestjs/config';

export interface AiConfig {
  openai: {
    apiKey: string;
    model: string;
    temperature: number;
  };
  claude: {
    apiKey: string;
    model: string;
  };
  langgraph: {
    enabled: boolean;
    apiUrl?: string;
  };
  defaultProvider: string;
  fallbackProvider: string;
  customProviders: Record<string, unknown>;
}

export default registerAs('ai', (): AiConfig => ({
  openai: {
    apiKey: process.env.OPENAI_API_KEY!,
    model: process.env.OPENAI_MODEL!,
    temperature: parseFloat(process.env.OPENAI_TEMPERATURE!),
  },
  claude: {
    apiKey: process.env.CLAUDE_API_KEY!,
    model: process.env.CLAUDE_MODEL!,
  },
  langgraph: {
    enabled: process.env.LANGGRAPH_ENABLED === 'true',
    apiUrl: process.env.LANGGRAPH_API_URL || undefined,
  },
  defaultProvider: process.env.AI_DEFAULT_PROVIDER!,
  fallbackProvider: process.env.AI_FALLBACK_PROVIDER!,
  customProviders: process.env.AI_CUSTOM_PROVIDERS
    ? (JSON.parse(process.env.AI_CUSTOM_PROVIDERS) as Record<string, unknown>)
    : {},
}));
