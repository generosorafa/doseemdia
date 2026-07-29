import assert from "node:assert/strict";
import { after, before, beforeEach, describe, test } from "node:test";
import { readFileSync } from "node:fs";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  Timestamp,
  updateDoc,
} from "firebase/firestore";

const PROJECT_ID = "doseemdia-rules-test";
const RULES = readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");
const now = Timestamp.fromDate(new Date("2026-07-29T12:00:00.000Z"));
let environment;

function medication(overrides = {}) {
  return {
    name: "Medicamento de teste",
    amount: 1,
    unit: "comprimido",
    mode: "interval",
    intervalHours: 8,
    startsAt: now,
    durationDays: 5,
    privateNotifications: true,
    createdAt: now,
    updatedAt: now,
    syncState: "ready",
    ...overrides,
  };
}

function dose(overrides = {}) {
  return {
    scheduledAt: now,
    status: "pending",
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

async function seedMedication(userId = "alice", medicationId = "med-test-0001") {
  await environment.withSecurityRulesDisabled(async (context) => {
    await setDoc(
      doc(context.firestore(), "users", userId, "medications", medicationId),
      medication(),
    );
  });
}

before(async () => {
  environment = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { rules: RULES },
  });
});

beforeEach(async () => {
  await environment.clearFirestore();
});

after(async () => {
  await environment.cleanup();
});

describe("isolamento de conta", () => {
  test("permite criar, listar e ler somente os próprios tratamentos", async () => {
    const alice = environment.authenticatedContext("alice").firestore();
    const medicationRef = doc(
      alice,
      "users",
      "alice",
      "medications",
      "med-test-0001",
    );

    await assertSucceeds(setDoc(medicationRef, medication()));
    await assertSucceeds(getDoc(medicationRef));
    const result = await assertSucceeds(
      getDocs(collection(alice, "users", "alice", "medications")),
    );
    assert.equal(result.size, 1);
  });

  test("impede outra conta de ler, listar, escrever ou apagar", async () => {
    await seedMedication();
    const bob = environment.authenticatedContext("bob").firestore();
    const aliceMedication = doc(
      bob,
      "users",
      "alice",
      "medications",
      "med-test-0001",
    );

    await assertFails(getDoc(aliceMedication));
    await assertFails(
      getDocs(collection(bob, "users", "alice", "medications")),
    );
    await assertFails(setDoc(aliceMedication, medication()));
    await assertFails(deleteDoc(aliceMedication));
  });

  test("impede usuário anônimo e caminhos não previstos", async () => {
    await seedMedication();
    const anonymous = environment.unauthenticatedContext().firestore();
    const alice = environment.authenticatedContext("alice").firestore();

    await assertFails(
      getDoc(
        doc(
          anonymous,
          "users",
          "alice",
          "medications",
          "med-test-0001",
        ),
      ),
    );
    await assertFails(setDoc(doc(alice, "admin", "settings"), { open: true }));
    await assertFails(getDoc(doc(alice, "users", "alice")));
  });

  test("nega consulta global que poderia misturar usuários", async () => {
    await seedMedication();
    const alice = environment.authenticatedContext("alice").firestore();

    await assertFails(getDocs(collectionGroup(alice, "medications")));
  });
});

describe("validação de esquema e campos imutáveis", () => {
  test("recusa campos inesperados e combinações de agenda inválidas", async () => {
    const alice = environment.authenticatedContext("alice").firestore();
    const unexpected = doc(
      alice,
      "users",
      "alice",
      "medications",
      "med-test-0001",
    );
    const invalidMode = doc(
      alice,
      "users",
      "alice",
      "medications",
      "med-test-0002",
    );

    await assertFails(
      setDoc(unexpected, medication({ admin: true })),
    );
    await assertFails(
      setDoc(
        invalidMode,
        medication({
          mode: "times",
          times: ["08:00"],
          intervalHours: 8,
        }),
      ),
    );
  });

  test("permite a transição controlada de envio para pronto", async () => {
    const alice = environment.authenticatedContext("alice").firestore();
    const medicationRef = doc(
      alice,
      "users",
      "alice",
      "medications",
      "med-test-0001",
    );

    await assertSucceeds(
      setDoc(medicationRef, medication({ syncState: "uploading" })),
    );
    await assertSucceeds(
      updateDoc(medicationRef, {
        syncState: "ready",
        updatedAt: Timestamp.fromMillis(now.toMillis() + 1000),
      }),
    );
    await assertFails(
      updateDoc(medicationRef, {
        name: "Nome alterado fora do fluxo permitido",
        updatedAt: Timestamp.fromMillis(now.toMillis() + 2000),
      }),
    );
  });

  test("aceita dose própria e valida recordedAt conforme o status", async () => {
    await seedMedication();
    const alice = environment.authenticatedContext("alice").firestore();
    const pendingRef = doc(
      alice,
      "users",
      "alice",
      "medications",
      "med-test-0001",
      "doses",
      "dose-test-0001",
    );
    const invalidTakenRef = doc(
      alice,
      "users",
      "alice",
      "medications",
      "med-test-0001",
      "doses",
      "dose-test-0002",
    );

    await assertSucceeds(setDoc(pendingRef, dose()));
    await assertFails(setDoc(invalidTakenRef, dose({ status: "taken" })));
    await assertSucceeds(
      updateDoc(pendingRef, {
        status: "taken",
        recordedAt: Timestamp.fromMillis(now.toMillis() + 1000),
        updatedAt: Timestamp.fromMillis(now.toMillis() + 1000),
      }),
    );
  });

  test("impede alterar horário e criação originais da dose", async () => {
    await seedMedication();
    const alice = environment.authenticatedContext("alice").firestore();
    const doseRef = doc(
      alice,
      "users",
      "alice",
      "medications",
      "med-test-0001",
      "doses",
      "dose-test-0001",
    );
    await setDoc(doseRef, dose());

    await assertFails(
      updateDoc(doseRef, {
        scheduledAt: Timestamp.fromMillis(now.toMillis() + 3600000),
        updatedAt: Timestamp.fromMillis(now.toMillis() + 1000),
      }),
    );
    await assertFails(
      updateDoc(doseRef, {
        createdAt: Timestamp.fromMillis(now.toMillis() + 1000),
        updatedAt: Timestamp.fromMillis(now.toMillis() + 1000),
      }),
    );
  });

  test("impede uma conta de registrar dose no tratamento de outra", async () => {
    await seedMedication();
    const bob = environment.authenticatedContext("bob").firestore();
    const aliceDose = doc(
      bob,
      "users",
      "alice",
      "medications",
      "med-test-0001",
      "doses",
      "dose-test-0001",
    );

    await assertFails(setDoc(aliceDose, dose()));
    await assertFails(getDoc(aliceDose));
  });
});
