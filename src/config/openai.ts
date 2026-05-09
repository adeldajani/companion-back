import { AzureOpenAI } from "openai";
import { env } from "./env";

export const openaiClient = new AzureOpenAI({
  endpoint: env.AOAI_EP,
  apiKey: env.AOAI_KEY,
  apiVersion: env.API_VER_OAI,
  deployment: env.CHAT_DEP,
});
