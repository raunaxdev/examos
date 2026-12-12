export function firestoreBaseUrl() {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  if (!projectId) throw new Error("NEXT_PUBLIC_FIREBASE_PROJECT_ID is not configured");
  return `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents`;
}

function decodeValue(value: Record<string, unknown>): unknown {
  if ("stringValue" in value) return value.stringValue;
  if ("booleanValue" in value) return value.booleanValue;
  if ("integerValue" in value) return Number(value.integerValue);
  if ("doubleValue" in value) return Number(value.doubleValue);
  if ("arrayValue" in value) {
    const items = (value.arrayValue as { values?: Record<string, unknown>[] }).values ?? [];
    return items.map(decodeValue);
  }
  if ("mapValue" in value) {
    const fields = (value.mapValue as { fields?: Record<string, Record<string, unknown>> }).fields ?? {};
    return decodeFields(fields);
  }
  return null;
}

export function decodeFields(fields: Record<string, Record<string, unknown>> = {}) {
  return Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, decodeValue(value)]));
}

function encodeValue(value: unknown): Record<string, unknown> {
  if (typeof value === "string") return { stringValue: value };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "number") return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encodeValue) } };
  if (value && typeof value === "object") {
    return { mapValue: { fields: encodeFields(value as Record<string, unknown>) } };
  }
  return { nullValue: null };
}

export function encodeFields(data: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(data).map(([key, value]) => [key, encodeValue(value)]));
}

export async function listFirestoreCollection<T>(collectionName: string): Promise<(T & { id: string })[]> {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim();
  if (!apiKey) throw new Error("NEXT_PUBLIC_FIREBASE_API_KEY is not configured");
  const response = await fetch(`${firestoreBaseUrl()}/${collectionName}?pageSize=500&key=${encodeURIComponent(apiKey)}`, {
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Firestore ${collectionName} read failed: ${response.status}`);
  const payload = await response.json();
  return (payload.documents ?? []).map((document: { name: string; fields?: Record<string, Record<string, unknown>> }) => ({
    id: document.name.split("/").pop()!,
    ...decodeFields(document.fields),
  })) as (T & { id: string })[];
}

export async function setFirestoreDocument(collectionName: string, documentId: string, data: Record<string, unknown>) {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim();
  if (!apiKey) throw new Error("NEXT_PUBLIC_FIREBASE_API_KEY is not configured");
  const url = `${firestoreBaseUrl()}/${collectionName}/${encodeURIComponent(documentId)}?key=${encodeURIComponent(apiKey)}`;
  const response = await fetch(url, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fields: encodeFields(data) }),
  });
  if (!response.ok) throw new Error(`Firestore ${collectionName} write failed: ${response.status}`);
}
