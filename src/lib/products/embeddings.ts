import "server-only";

import { GoogleGenAI } from "@google/genai";

export const PRODUCT_EMBEDDING_MODEL = "gemini-embedding-001";
export const PRODUCT_EMBEDDING_DIMENSIONS = 768;

function client(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY manquante : génération des embeddings indisponible.");
  return new GoogleGenAI({ apiKey });
}

export async function embedProductDocument(text: string): Promise<number[]> {
  const response = await client().models.embedContent({
    model: PRODUCT_EMBEDDING_MODEL,
    contents: text,
    config: { taskType: "RETRIEVAL_DOCUMENT", outputDimensionality: PRODUCT_EMBEDDING_DIMENSIONS },
  });
  const values = response.embeddings?.[0]?.values;
  if (!values || values.length !== PRODUCT_EMBEDDING_DIMENSIONS) {
    throw new Error("Gemini a renvoyé un embedding produit invalide.");
  }
  return values;
}

export async function embedProductQuery(text: string): Promise<number[]> {
  const response = await client().models.embedContent({
    model: PRODUCT_EMBEDDING_MODEL,
    contents: text,
    config: { taskType: "RETRIEVAL_QUERY", outputDimensionality: PRODUCT_EMBEDDING_DIMENSIONS },
  });
  const values = response.embeddings?.[0]?.values;
  if (!values || values.length !== PRODUCT_EMBEDDING_DIMENSIONS) {
    throw new Error("Gemini a renvoyé un embedding de recherche invalide.");
  }
  return values;
}
