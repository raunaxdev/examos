import { initializeApp, getApps } from "firebase/app";
import { getAuth } from "firebase/auth";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  setDoc,
  updateDoc,
  type DocumentData,
} from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const hasConfig = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
const app = hasConfig ? (getApps().length ? getApps()[0] : initializeApp(firebaseConfig)) : null;
export const auth = app ? getAuth(app) : null;
export const db = app ? getFirestore(app) : null;

function requireDb() {
  if (!db) throw new Error("Firebase is not configured. Add the values in .env.local.");
  return db;
}

export async function getCollection<T extends DocumentData>(name: string): Promise<(T & { id: string })[]> {
  const snapshot = await getDocs(collection(requireDb(), name));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as T & { id: string }));
}

export async function getDocument<T extends DocumentData>(name: string, id: string): Promise<(T & { id: string }) | null> {
  const snapshot = await getDoc(doc(requireDb(), name, id));
  return snapshot.exists() ? ({ id: snapshot.id, ...snapshot.data() } as T & { id: string }) : null;
}

export async function addDocument<T extends DocumentData>(name: string, data: T) {
  return addDoc(collection(requireDb(), name), data);
}

export async function setDocument<T extends DocumentData>(name: string, id: string, data: T) {
  await setDoc(doc(requireDb(), name, id), data, { merge: true });
}

export async function updateDocument(name: string, id: string, data: DocumentData) {
  await updateDoc(doc(requireDb(), name, id), data);
}

export async function deleteDocument(name: string, id: string) {
  await deleteDoc(doc(requireDb(), name, id));
}

export async function clearCollection(name: string) {
  const rows = await getDocs(collection(requireDb(), name));
  await Promise.all(rows.docs.map((item) => deleteDoc(item.ref)));
}
