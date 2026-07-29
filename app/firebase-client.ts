"use client";

import {
  browserLocalPersistence,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from "firebase/auth";
import {
  getApp,
  getApps,
  initializeApp,
  type FirebaseApp,
  type FirebaseOptions,
} from "firebase/app";
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
} from "firebase/app-check";
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  initializeFirestore,
  memoryLocalCache,
  onSnapshot,
  Timestamp,
  updateDoc,
  writeBatch,
  type DocumentData,
  type Firestore,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import type { Dose, DoseStatus, Medication, ScheduleMode } from "./schedule";
import {
  firebaseAppCheckConfigured,
  firebaseConfigured,
} from "./firebase-config";

export type FirebaseAccount = {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
};

export type MigrationResult = {
  imported: number;
  renamed: number;
};

const firebaseOptions: FirebaseOptions = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

let appCheckStarted = false;
let firestore: Firestore | null = null;

function toAccount(user: User | null): FirebaseAccount | null {
  if (!user) return null;
  return {
    uid: user.uid,
    displayName: user.displayName,
    email: user.email,
    photoURL: user.photoURL,
  };
}

function getClientApp(): FirebaseApp {
  if (typeof window === "undefined") {
    throw new Error("O Firebase só pode ser iniciado no navegador.");
  }
  if (!firebaseConfigured) {
    throw new Error("O projeto Firebase ainda não foi configurado.");
  }

  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseOptions);

  if (firebaseAppCheckConfigured && !appCheckStarted) {
    if (
      import.meta.env.DEV &&
      import.meta.env.VITE_FIREBASE_APP_CHECK_DEBUG_TOKEN === "true"
    ) {
      (
        globalThis as typeof globalThis & {
          FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean;
        }
      ).FIREBASE_APPCHECK_DEBUG_TOKEN = true;
    }

    try {
      initializeAppCheck(app, {
        provider: new ReCaptchaEnterpriseProvider(
          import.meta.env.VITE_FIREBASE_APP_CHECK_SITE_KEY,
        ),
        isTokenAutoRefreshEnabled: true,
      });
      appCheckStarted = true;
    } catch {
      // Atualizações rápidas em desenvolvimento podem tentar inicializar duas vezes.
    }
  }

  return app;
}

function getClientFirestore() {
  if (!firestore) {
    firestore = initializeFirestore(getClientApp(), {
      localCache: memoryLocalCache(),
    });
  }
  return firestore;
}

export function observeFirebaseAccount(
  onChange: (account: FirebaseAccount | null) => void,
  onError: (error: Error) => void,
) {
  if (!firebaseConfigured || typeof window === "undefined") {
    onChange(null);
    return () => undefined;
  }

  const auth = getAuth(getClientApp());
  void getRedirectResult(auth).catch((error: unknown) => {
    onError(
      error instanceof Error
        ? error
        : new Error("Não foi possível concluir a entrada com Google."),
    );
  });

  return onAuthStateChanged(
    auth,
    (user) => onChange(toAccount(user)),
    (error) => onError(error),
  );
}

export async function signInWithGoogle() {
  const auth = getAuth(getClientApp());
  await setPersistence(auth, browserLocalPersistence);

  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });

  const useRedirect =
    window.matchMedia("(max-width: 760px)").matches ||
    window.matchMedia("(pointer: coarse)").matches;

  if (useRedirect) {
    await signInWithRedirect(auth, provider);
    return null;
  }

  const result = await signInWithPopup(auth, provider);
  return toAccount(result.user);
}

export async function signOutFirebase() {
  await signOut(getAuth(getClientApp()));
}

function timestampFrom(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error("Data inválida no tratamento.");
  }
  return Timestamp.fromDate(date);
}

function timestampToIso(value: unknown) {
  if (
    typeof value === "object" &&
    value !== null &&
    "toDate" in value &&
    typeof value.toDate === "function"
  ) {
    return value.toDate().toISOString();
  }
  throw new Error("Data inválida recebida da nuvem.");
}

function medicationDocument(medication: Medication, syncState: "uploading" | "ready") {
  const payload: Record<string, unknown> = {
    name: medication.name,
    amount: medication.amount,
    unit: medication.unit,
    mode: medication.mode,
    startsAt: timestampFrom(medication.startsAt),
    durationDays: medication.durationDays,
    privateNotifications: medication.privateNotifications,
    createdAt: timestampFrom(medication.createdAt),
    updatedAt: Timestamp.now(),
    syncState,
  };

  if (medication.intervalHours !== undefined) {
    payload.intervalHours = medication.intervalHours;
  }
  if (medication.times !== undefined) payload.times = medication.times;
  if (medication.notes !== undefined) payload.notes = medication.notes;

  return payload;
}

function cloudDocumentMatchesMedication(
  data: DocumentData,
  medication: Medication,
) {
  return (
    data.name === medication.name &&
    Number(data.amount) === medication.amount &&
    data.unit === medication.unit &&
    data.mode === medication.mode &&
    timestampToIso(data.startsAt) === medication.startsAt &&
    Number(data.durationDays) === medication.durationDays &&
    timestampToIso(data.createdAt) === medication.createdAt
  );
}

function migrationMedicationId(medication: Medication) {
  const source = medication.id.replace(/[^a-zA-Z0-9_-]/g, "").slice(-32);
  const created = new Date(medication.createdAt).getTime().toString(36);
  return `med-migrated-${source}-${created}`.slice(0, 100);
}

function doseDocument(dose: Dose) {
  const now = Timestamp.now();
  const payload: Record<string, unknown> = {
    scheduledAt: timestampFrom(dose.scheduledAt),
    status: dose.status,
    createdAt: now,
    updatedAt: now,
  };
  if (dose.recordedAt) payload.recordedAt = timestampFrom(dose.recordedAt);
  return payload;
}

function readDose(snapshot: QueryDocumentSnapshot<DocumentData>): Dose {
  const data = snapshot.data();
  const status = data.status as DoseStatus;
  if (!["pending", "taken", "skipped"].includes(status)) {
    throw new Error("Status de dose inválido recebido da nuvem.");
  }

  return {
    id: snapshot.id,
    scheduledAt: timestampToIso(data.scheduledAt),
    status,
    recordedAt: data.recordedAt
      ? timestampToIso(data.recordedAt)
      : undefined,
  };
}

async function readMedication(
  uid: string,
  snapshot: QueryDocumentSnapshot<DocumentData>,
): Promise<Medication | null> {
  const data = snapshot.data();
  if (data.syncState !== "ready") return null;

  const doseSnapshots = await getDocs(
    collection(
      getClientFirestore(),
      "users",
      uid,
      "medications",
      snapshot.id,
      "doses",
    ),
  );

  const doses = doseSnapshots.docs
    .map(readDose)
    .sort(
      (first, second) =>
        new Date(first.scheduledAt).getTime() -
        new Date(second.scheduledAt).getTime(),
    );

  return {
    id: snapshot.id,
    name: String(data.name),
    amount: Number(data.amount),
    unit: String(data.unit),
    mode: data.mode as ScheduleMode,
    intervalHours:
      data.intervalHours === undefined ? undefined : Number(data.intervalHours),
    times: Array.isArray(data.times)
      ? data.times.map((time: unknown) => String(time))
      : undefined,
    startsAt: timestampToIso(data.startsAt),
    durationDays: Number(data.durationDays),
    notes: data.notes === undefined ? undefined : String(data.notes),
    privateNotifications: Boolean(data.privateNotifications),
    createdAt: timestampToIso(data.createdAt),
    doses,
  };
}

export function observeUserMedications(
  uid: string,
  onChange: (medications: Medication[]) => void,
  onError: (error: Error) => void,
) {
  let revision = 0;
  const medicationsRef = collection(
    getClientFirestore(),
    "users",
    uid,
    "medications",
  );

  return onSnapshot(
    medicationsRef,
    (snapshot) => {
      const currentRevision = ++revision;
      void Promise.all(
        snapshot.docs.map((medication) => readMedication(uid, medication)),
      )
        .then((medications) => {
          if (currentRevision !== revision) return;
          onChange(
            medications
              .filter((medication): medication is Medication =>
                Boolean(medication),
              )
              .sort(
                (first, second) =>
                  new Date(first.createdAt).getTime() -
                  new Date(second.createdAt).getTime(),
              ),
          );
        })
        .catch((error: unknown) => {
          onError(
            error instanceof Error
              ? error
              : new Error("Não foi possível ler os tratamentos."),
          );
        });
    },
    (error) => onError(error),
  );
}

async function commitDoseChunks(
  uid: string,
  medicationId: string,
  doses: Dose[],
) {
  const database = getClientFirestore();
  const chunkSize = 400;

  for (let offset = 0; offset < doses.length; offset += chunkSize) {
    const batch = writeBatch(database);
    for (const dose of doses.slice(offset, offset + chunkSize)) {
      batch.set(
        doc(
          database,
          "users",
          uid,
          "medications",
          medicationId,
          "doses",
          dose.id,
        ),
        doseDocument(dose),
      );
    }
    await batch.commit();
  }
}

export async function createCloudMedication(
  uid: string,
  medication: Medication,
) {
  const database = getClientFirestore();
  const medicationRef = doc(
    database,
    "users",
    uid,
    "medications",
    medication.id,
  );

  const existing = await getDoc(medicationRef);
  if (existing.exists()) {
    if (existing.data().syncState === "ready") {
      throw new Error("Este tratamento já existe na conta.");
    }
    const existingDoses = await getDocs(collection(medicationRef, "doses"));
    await deleteInChunks(existingDoses.docs);
    await deleteDoc(medicationRef);
  }

  const firstBatch = writeBatch(database);
  firstBatch.set(medicationRef, medicationDocument(medication, "uploading"));
  await firstBatch.commit();

  try {
    await commitDoseChunks(uid, medication.id, medication.doses);
    await updateDoc(medicationRef, {
      syncState: "ready",
      updatedAt: Timestamp.now(),
    });
  } catch (error) {
    try {
      await removeCloudMedication(uid, medication.id);
    } catch {
      // Um envio interrompido fica oculto por syncState e pode ser limpo
      // automaticamente na próxima tentativa ou pela exclusão da conta.
    }
    throw error;
  }
}

export async function updateCloudDose(
  uid: string,
  medicationId: string,
  doseId: string,
  status: DoseStatus,
) {
  const database = getClientFirestore();
  const medicationRef = doc(
    database,
    "users",
    uid,
    "medications",
    medicationId,
  );
  const doseRef = doc(medicationRef, "doses", doseId);
  const now = Timestamp.now();
  const batch = writeBatch(database);

  batch.update(doseRef, {
    status,
    recordedAt: status === "pending" ? deleteField() : now,
    updatedAt: now,
  });
  batch.update(medicationRef, { updatedAt: now });
  await batch.commit();
}

async function deleteInChunks(
  snapshots: QueryDocumentSnapshot<DocumentData>[],
) {
  const database = getClientFirestore();
  const chunkSize = 400;

  for (let offset = 0; offset < snapshots.length; offset += chunkSize) {
    const batch = writeBatch(database);
    for (const snapshot of snapshots.slice(offset, offset + chunkSize)) {
      batch.delete(snapshot.ref);
    }
    await batch.commit();
  }
}

export async function removeCloudMedication(uid: string, medicationId: string) {
  const database = getClientFirestore();
  const medicationRef = doc(
    database,
    "users",
    uid,
    "medications",
    medicationId,
  );
  const doses = await getDocs(collection(medicationRef, "doses"));
  await deleteInChunks(doses.docs);
  await deleteDoc(medicationRef);
}

export async function deleteAllCloudData(uid: string) {
  const medications = await getDocs(
    collection(getClientFirestore(), "users", uid, "medications"),
  );
  for (const medication of medications.docs) {
    await removeCloudMedication(uid, medication.id);
  }
}

export async function importLocalMedications(
  uid: string,
  localMedications: Medication[],
): Promise<MigrationResult> {
  let imported = 0;
  let renamed = 0;

  for (const medication of localMedications) {
    let medicationToImport = medication;
    const database = getClientFirestore();
    const originalRef = doc(
      database,
      "users",
      uid,
      "medications",
      medication.id,
    );
    const original = await getDoc(originalRef);

    if (
      original.exists() &&
      original.data().syncState === "ready" &&
      cloudDocumentMatchesMedication(original.data(), medication)
    ) {
      imported += 1;
      continue;
    }

    if (original.exists() && original.data().syncState === "ready") {
      medicationToImport = {
        ...medication,
        id: migrationMedicationId(medication),
      };
      renamed += 1;

      const migratedRef = doc(
        database,
        "users",
        uid,
        "medications",
        medicationToImport.id,
      );
      const migrated = await getDoc(migratedRef);
      if (
        migrated.exists() &&
        migrated.data().syncState === "ready" &&
        cloudDocumentMatchesMedication(migrated.data(), medicationToImport)
      ) {
        imported += 1;
        continue;
      }
    }

    await createCloudMedication(uid, medicationToImport);
    imported += 1;
  }

  return { imported, renamed };
}
