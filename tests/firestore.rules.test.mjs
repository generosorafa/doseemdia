import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  doc,
  getDoc,
  setDoc,
  Timestamp,
  updateDoc,
} from "firebase/firestore";
import { after, before, beforeEach, test } from "node:test";
import { readFile } from "node:fs/promises";

const projectId = "doseemdia-rules-test";
let environment;

function medication(overrides = {}) {
  const now = Timestamp.fromDate(new Date("2026-07-28T12:00:00Z"));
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
    ...overrides,
  };
}

function dose(overrides = {}) {
  const now = Timestamp.fromDate(new Date("2026-07-28T12:00:00Z"));
  return {
    scheduledAt: now,
    status: "pending",
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

before(async () => {
  environment = await initializeTestEnvironment({
    projectId,
    firestore: {
      rules: await readFile("firestore.rules", "utf8"),
    },
  });
});

beforeEach(async () => {
  await environment.clearFirestore();
});

after(async () => {
  await environment.cleanup();
});

test("usuário autenticado cria e lê somente o próprio medicamento", async () => {
  const alice = environment.authenticatedContext("alice").firestore();
  const ownMedication = doc(
    alice,
    "users/alice/medications/medicamento-1",
  );

  await assertSucceeds(setDoc(ownMedication, medication()));
  await assertSucceeds(getDoc(ownMedication));
});

test("outra conta não lê nem altera o medicamento", async () => {
  await environment.withSecurityRulesDisabled(async (context) => {
    await setDoc(
      doc(context.firestore(), "users/alice/medications/medicamento-1"),
      medication(),
    );
  });

  const bob = environment.authenticatedContext("bob").firestore();
  const aliceMedication = doc(
    bob,
    "users/alice/medications/medicamento-1",
  );

  await assertFails(getDoc(aliceMedication));
  await assertFails(
    updateDoc(aliceMedication, {
      name: "Tentativa de alteração",
      updatedAt: Timestamp.now(),
    }),
  );
});

test("acesso sem login é negado", async () => {
  const anonymous = environment.unauthenticatedContext().firestore();
  await assertFails(
    getDoc(doc(anonymous, "users/alice/medications/medicamento-1")),
  );
});

test("dados fora do formato permitido são rejeitados", async () => {
  const alice = environment.authenticatedContext("alice").firestore();
  await assertFails(
    setDoc(
      doc(alice, "users/alice/medications/medicamento-1"),
      medication({ unexpectedSecret: "não permitido" }),
    ),
  );
});

test("doses seguem o mesmo isolamento por usuário", async () => {
  await environment.withSecurityRulesDisabled(async (context) => {
    await setDoc(
      doc(context.firestore(), "users/alice/medications/medicamento-1"),
      medication(),
    );
  });

  const alice = environment.authenticatedContext("alice").firestore();
  const bob = environment.authenticatedContext("bob").firestore();
  const ownDose = doc(
    alice,
    "users/alice/medications/medicamento-1/doses/dose-1",
  );
  const aliceDoseAsBob = doc(
    bob,
    "users/alice/medications/medicamento-1/doses/dose-1",
  );

  await assertSucceeds(setDoc(ownDose, dose()));
  await assertFails(getDoc(aliceDoseAsBob));
});

test("caminhos não previstos permanecem bloqueados", async () => {
  const alice = environment.authenticatedContext("alice").firestore();
  await assertFails(
    setDoc(doc(alice, "public/medicamento-1"), { name: "Exposto" }),
  );
});
