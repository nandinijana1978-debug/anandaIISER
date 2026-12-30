import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, it } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  deleteDoc,
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';

const PROJECT_ID = 'iatx-edge-rules-test';
const ADMIN_EMAIL = 'ajana2006@gmail.com';
const ADMIN_UID = 'admin_uid';
const USER_A = 'student_a';
const USER_B = 'student_b';
const USER_A_EMAIL = 'student_a@example.com';
const USER_B_EMAIL = 'student_b@example.com';

let testEnv: RulesTestEnvironment;

function parseEmulatorHost(): { host: string; port: number } {
  const raw = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
  const [host, portStr] = raw.split(':');
  return { host: host || '127.0.0.1', port: Number(portStr) || 8080 };
}

function formatBe(n: number, editCount = 0): string {
  const base = `NSI27-BE-${String(n).padStart(3, '0')}`;
  return editCount > 0 ? `${base}-ED-${editCount}` : base;
}

function formatAe(n: number, editCount = 0): string {
  const base = `NSI27-AE-${String(n).padStart(4, '0')}`;
  return editCount > 0 ? `${base}-ED-${editCount}` : base;
}

function studentDb(uid: string, email: string): Firestore {
  return testEnv
    .authenticatedContext(uid, { email, email_verified: true })
    .firestore() as unknown as Firestore;
}

function adminDb(): Firestore {
  return testEnv
    .authenticatedContext(ADMIN_UID, { email: ADMIN_EMAIL, email_verified: true })
    .firestore() as unknown as Firestore;
}

async function seedAccessAndConsent(uids: string[]): Promise<void> {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'siteConfig', 'collegeDeciderAccess'), {
      accessMode: 'all_verified',
      allowedUserIds: [],
    });
    for (const uid of uids) {
      await setDoc(doc(db, 'collegeDeciderConsents', uid), {
        consentVersion: 'v2_database_12m',
        under18ParentAgreed: true,
      });
    }
  });
}

function makeBaseRequestPayload(params: {
  userId: string;
  email: string;
  name: string;
  mode: 'before_exam' | 'after_exam';
  counsellingCode: string;
  modeA?: Record<string, unknown>;
  modeB?: Record<string, unknown>;
}) {
  const requestId = `${params.userId}_${params.mode}`;
  return {
    requestId,
    userId: params.userId,
    studentName: params.name,
    studentEmail: params.email,
    mode: params.mode,
    counsellingCode: params.counsellingCode,
    status: 'pending',
    revisionNumber: 1,
    modeA: params.modeA ?? { homeState: 'Kerala' },
    modeB: params.modeB ?? { category: 'General', marks: '140' },
    customOrderIds: null,
    adminCustomOrderIds: null,
    resubmitState: 'none',
    resubmitRequestedAt: null,
    resubmitAllowedAt: null,
    resubmitOutcome: 'none',
    resubmitOutcomeAt: null,
    pendingResubmitData: null,
    previousRevisionSnapshot: null,
    schemaVersion: 2,
    submittedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    sentAt: null,
  };
}

async function runFirstSubmitTransaction(params: {
  db: Firestore;
  uid: string;
  email: string;
  name: string;
  mode: 'before_exam' | 'after_exam';
}): Promise<{ seq: number; code: string }> {
  const { db, uid, email, name, mode } = params;
  const counterRef = doc(db, 'collegeDeciderCounters', mode);
  const codeRef = doc(db, 'collegeDeciderCodes', uid);
  const reqRef = doc(db, 'counsellingRequests', `${uid}_${mode}`);

  return runTransaction(db, async (tx) => {
    const reqSnap = await tx.get(reqRef);
    const codeSnap = await tx.get(codeRef);
    const counterSnap = await tx.get(counterRef);
    assert.equal(reqSnap.exists(), false);

    const existingCode = codeSnap.exists() ? (codeSnap.data() as Record<string, unknown>) : {};
    const prevIssued = counterSnap.exists() ? Number(counterSnap.data().lastIssued ?? 0) : 0;
    const nextSeq = prevIssued + 1;
    const code = mode === 'before_exam' ? formatBe(nextSeq) : formatAe(nextSeq);

    tx.set(counterRef, {
      mode,
      lastIssued: nextSeq,
      updatedAt: serverTimestamp(),
    });

    const nextCodeDoc: Record<string, unknown> = {
      ...existingCode,
      userId: uid,
      updatedAt: serverTimestamp(),
    };
    if (mode === 'before_exam') {
      nextCodeDoc.beforeExamBaseCode = code;
      nextCodeDoc.beforeExamNumber = nextSeq;
      nextCodeDoc.beforeExamEditCount = 0;
      nextCodeDoc.beforeExamLatestCode = code;
    } else {
      nextCodeDoc.afterExamBaseCode = code;
      nextCodeDoc.afterExamNumber = nextSeq;
      nextCodeDoc.afterExamEditCount = 0;
      nextCodeDoc.afterExamLatestCode = code;
    }
    tx.set(codeRef, nextCodeDoc);

    tx.set(
      reqRef,
      makeBaseRequestPayload({ userId: uid, email, name, mode, counsellingCode: code })
    );
    return { seq: nextSeq, code };
  });
}

async function runAdminApproveStagedTransaction(params: {
  db: Firestore;
  requestId: string;
  expectedRevision: number;
}): Promise<{ applied: boolean; code?: string; revisionNumber?: number }> {
  const { db, requestId, expectedRevision } = params;
  const reqRef = doc(db, 'counsellingRequests', requestId);

  return runTransaction(db, async (tx) => {
    const reqSnap = await tx.get(reqRef);
    assert.equal(reqSnap.exists(), true);
    const live = reqSnap.data() as Record<string, unknown>;
    if (live.revisionNumber !== expectedRevision) {
      return { applied: false };
    }

    const mode = live.mode === 'after_exam' ? 'after_exam' : 'before_exam';
    const userId = String(live.userId);
    const codeRef = doc(db, 'collegeDeciderCodes', userId);
    const codeSnap = await tx.get(codeRef);
    const codeData = codeSnap.exists() ? (codeSnap.data() as Record<string, unknown>) : null;
    const baseKey = mode === 'before_exam' ? 'beforeExamBaseCode' : 'afterExamBaseCode';
    const numKey = mode === 'before_exam' ? 'beforeExamNumber' : 'afterExamNumber';
    const editKey = mode === 'before_exam' ? 'beforeExamEditCount' : 'afterExamEditCount';
    const latestKey = mode === 'before_exam' ? 'beforeExamLatestCode' : 'afterExamLatestCode';

    let nextCode = String(live.counsellingCode);
    if (codeData && typeof codeData[baseKey] === 'string' && typeof codeData[numKey] === 'number') {
      const nextEdit = Number(codeData[editKey] ?? 0) + 1;
      nextCode =
        mode === 'before_exam'
          ? formatBe(Number(codeData[numKey]), nextEdit)
          : formatAe(Number(codeData[numKey]), nextEdit);
      tx.update(codeRef, {
        [editKey]: nextEdit,
        [latestKey]: nextCode,
        updatedAt: serverTimestamp(),
      });
    }

    const staged = live.pendingResubmitData as Record<string, unknown>;
    const nextRev = Number(live.revisionNumber) + 1;
    tx.update(reqRef, {
      studentName: staged.studentName,
      counsellingCode: nextCode,
      status: 'pending',
      revisionNumber: nextRev,
      modeA: staged.modeA,
      modeB: staged.modeB,
      customOrderIds: staged.customOrderIds ?? null,
      adminCustomOrderIds: null,
      pendingResubmitData: null,
      previousRevisionSnapshot: {
        revisionNumber: live.revisionNumber,
        studentName: live.studentName,
        counsellingCode: live.counsellingCode,
        modeA: live.modeA,
        modeB: live.modeB,
        customOrderIds: live.customOrderIds ?? null,
        archivedAt: serverTimestamp(),
      },
      resubmitState: 'none',
      resubmitRequestedAt: null,
      resubmitAllowedAt: null,
      resubmitOutcome: 'applied',
      resubmitOutcomeAt: serverTimestamp(),
      sentAt: null,
      updatedAt: serverTimestamp(),
    });
    return { applied: true, code: nextCode, revisionNumber: nextRev };
  });
}

describe('College Decider counselling code security rules', () => {
  before(async () => {
    const { host, port } = parseEmulatorHost();
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: {
        host,
        port,
        rules: readFileSync('firestore.rules', 'utf8'),
      },
    });
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await seedAccessAndConsent([USER_A, USER_B]);
  });

  after(async () => {
    await testEnv.cleanup();
  });

  it('issues sequential BE (3-digit) and AE (4-digit) codes for two different users', async () => {
    const dbA = studentDb(USER_A, USER_A_EMAIL);
    const dbB = studentDb(USER_B, USER_B_EMAIL);

    const aBe = await assertSucceeds(
      runFirstSubmitTransaction({
        db: dbA,
        uid: USER_A,
        email: USER_A_EMAIL,
        name: 'Alice',
        mode: 'before_exam',
      })
    );
    const bBe = await assertSucceeds(
      runFirstSubmitTransaction({
        db: dbB,
        uid: USER_B,
        email: USER_B_EMAIL,
        name: 'Bob',
        mode: 'before_exam',
      })
    );
    assert.equal(aBe.code, 'NSI27-BE-001');
    assert.equal(bBe.code, 'NSI27-BE-002');

    const aAe = await assertSucceeds(
      runFirstSubmitTransaction({
        db: dbA,
        uid: USER_A,
        email: USER_A_EMAIL,
        name: 'Alice',
        mode: 'after_exam',
      })
    );
    const bAe = await assertSucceeds(
      runFirstSubmitTransaction({
        db: dbB,
        uid: USER_B,
        email: USER_B_EMAIL,
        name: 'Bob',
        mode: 'after_exam',
      })
    );
    assert.equal(aAe.code, 'NSI27-AE-0001');
    assert.equal(bAe.code, 'NSI27-AE-0002');
  });

  it('serializes concurrent first-time submissions with no duplicate numbers', async () => {
    const dbA = studentDb(USER_A, USER_A_EMAIL);
    const dbB = studentDb(USER_B, USER_B_EMAIL);

    const [resA, resB] = await Promise.all([
      runFirstSubmitTransaction({
        db: dbA,
        uid: USER_A,
        email: USER_A_EMAIL,
        name: 'Alice',
        mode: 'after_exam',
      }),
      runFirstSubmitTransaction({
        db: dbB,
        uid: USER_B,
        email: USER_B_EMAIL,
        name: 'Bob',
        mode: 'after_exam',
      }),
    ]);

    const sorted = [resA.seq, resB.seq].sort((x, y) => x - y);
    assert.deepEqual(sorted, [1, 2]);
    assert.notEqual(resA.code, resB.code);
  });

  it('supports staging, unlocked changed resubmit (Branch B1 atomic -ED-N), and unchanged no-op (Branch B2)', async () => {
    const dbA = studentDb(USER_A, USER_A_EMAIL);
    const aDb = adminDb();
    await runFirstSubmitTransaction({
      db: dbA,
      uid: USER_A,
      email: USER_A_EMAIL,
      name: 'Alice',
      mode: 'before_exam',
    });

    const reqRef = doc(dbA, 'counsellingRequests', `${USER_A}_before_exam`);
    const codeRef = doc(dbA, 'collegeDeciderCodes', USER_A);

    // Branch A: Stage updated answers (code stays NSI27-BE-001)
    await assertSucceeds(
      updateDoc(reqRef, {
        resubmitState: 'requested',
        resubmitRequestedAt: serverTimestamp(),
        pendingResubmitData: {
          studentName: 'Alice',
          counsellingCode: 'NSI27-BE-001',
          modeA: { homeState: 'Karnataka' },
          modeB: { category: 'General', marks: '140' },
          customOrderIds: null,
          stagedAt: serverTimestamp(),
        },
        resubmitOutcome: 'none',
        resubmitOutcomeAt: null,
        updatedAt: serverTimestamp(),
      })
    );

    // Admin unlocks without applying (Branch 1)
    await assertSucceeds(
      updateDoc(doc(aDb, 'counsellingRequests', `${USER_A}_before_exam`), {
        resubmitState: 'allowed',
        resubmitAllowedAt: serverTimestamp(),
        resubmitOutcome: 'allowed',
        resubmitOutcomeAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Branch B1: Direct submit with changed answers atomically bumps -ED-1
    await assertSucceeds(
      runTransaction(dbA, async (tx) => {
        const reqSnap = await tx.get(reqRef);
        const live = reqSnap.data() as Record<string, unknown>;
        tx.update(codeRef, {
          beforeExamEditCount: 1,
          beforeExamLatestCode: 'NSI27-BE-001-ED-1',
          updatedAt: serverTimestamp(),
        });
        tx.update(reqRef, {
          studentName: 'Alice',
          studentEmail: USER_A_EMAIL,
          counsellingCode: 'NSI27-BE-001-ED-1',
          status: 'pending',
          revisionNumber: 2,
          modeA: { homeState: 'Tamil Nadu' },
          modeB: { category: 'General', marks: '155' },
          customOrderIds: null,
          adminCustomOrderIds: null,
          resubmitState: 'none',
          resubmitRequestedAt: null,
          resubmitAllowedAt: null,
          resubmitOutcome: 'none',
          resubmitOutcomeAt: null,
          pendingResubmitData: null,
          previousRevisionSnapshot: {
            revisionNumber: 1,
            studentName: live.studentName,
            counsellingCode: live.counsellingCode,
            modeA: live.modeA,
            modeB: live.modeB,
            customOrderIds: null,
            archivedAt: serverTimestamp(),
          },
          schemaVersion: 2,
          updatedAt: serverTimestamp(),
          sentAt: null,
        });
      })
    );

    const afterB1 = await getDoc(reqRef);
    assert.equal(afterB1.data()?.counsellingCode, 'NSI27-BE-001-ED-1');
    assert.equal(afterB1.data()?.revisionNumber, 2);

    // Branch B2: Admin unlocks again, student submits unchanged -> no-op close, no -ED-2
    await assertSucceeds(
      updateDoc(doc(aDb, 'counsellingRequests', `${USER_A}_before_exam`), {
        resubmitState: 'allowed',
        resubmitAllowedAt: serverTimestamp(),
        resubmitOutcome: 'allowed',
        resubmitOutcomeAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      updateDoc(reqRef, {
        resubmitState: 'none',
        resubmitAllowedAt: null,
        resubmitOutcome: 'none',
        resubmitOutcomeAt: null,
        updatedAt: serverTimestamp(),
      })
    );
    const codeAfterB2 = await getDoc(codeRef);
    assert.equal(codeAfterB2.data()?.beforeExamEditCount, 1);
    assert.equal(codeAfterB2.data()?.beforeExamLatestCode, 'NSI27-BE-001-ED-1');
  });

  it('atomically increments -ED-N on Admin Approve & Apply, and concurrent double-approve increments only once', async () => {
    const dbA = studentDb(USER_A, USER_A_EMAIL);
    const aDb = adminDb();
    await runFirstSubmitTransaction({
      db: dbA,
      uid: USER_A,
      email: USER_A_EMAIL,
      name: 'Alice',
      mode: 'after_exam',
    });

    const reqId = `${USER_A}_after_exam`;
    await assertSucceeds(
      updateDoc(doc(dbA, 'counsellingRequests', reqId), {
        resubmitState: 'requested',
        resubmitRequestedAt: serverTimestamp(),
        pendingResubmitData: {
          studentName: 'Alice Updated',
          counsellingCode: 'NSI27-AE-0001',
          modeA: { homeState: 'Delhi' },
          modeB: { category: 'OBC-NCL', marks: '165' },
          customOrderIds: [1, 2, 3],
          stagedAt: serverTimestamp(),
        },
        resubmitOutcome: 'none',
        resubmitOutcomeAt: null,
        updatedAt: serverTimestamp(),
      })
    );

    const [r1, r2] = await Promise.all([
      runAdminApproveStagedTransaction({ db: aDb, requestId: reqId, expectedRevision: 1 }),
      runAdminApproveStagedTransaction({ db: aDb, requestId: reqId, expectedRevision: 1 }),
    ]);

    const appliedCount = [r1, r2].filter((r) => r.applied).length;
    assert.equal(appliedCount, 1);

    const reqSnap = await getDoc(doc(aDb, 'counsellingRequests', reqId));
    const codeSnap = await getDoc(doc(aDb, 'collegeDeciderCodes', USER_A));
    assert.equal(reqSnap.data()?.revisionNumber, 2);
    assert.equal(reqSnap.data()?.counsellingCode, 'NSI27-AE-0001-ED-1');
    assert.equal(codeSnap.data()?.afterExamEditCount, 1);
    assert.equal(codeSnap.data()?.afterExamLatestCode, 'NSI27-AE-0001-ED-1');
  });

  it('rejects tampered counter, code, and admin base-code mutation attempts', async () => {
    const dbA = studentDb(USER_A, USER_A_EMAIL);
    const aDb = adminDb();

    // 1. Standalone counter increment without writing code doc
    await assertFails(
      setDoc(doc(dbA, 'collegeDeciderCounters', 'before_exam'), {
        mode: 'before_exam',
        lastIssued: 1,
        updatedAt: serverTimestamp(),
      })
    );

    // 2. Skip counter (+2)
    const skipBatch = writeBatch(dbA);
    skipBatch.set(doc(dbA, 'collegeDeciderCounters', 'before_exam'), {
      mode: 'before_exam',
      lastIssued: 2,
      updatedAt: serverTimestamp(),
    });
    skipBatch.set(doc(dbA, 'collegeDeciderCodes', USER_A), {
      userId: USER_A,
      beforeExamBaseCode: 'NSI27-BE-002',
      beforeExamNumber: 2,
      beforeExamEditCount: 0,
      beforeExamLatestCode: 'NSI27-BE-002',
      updatedAt: serverTimestamp(),
    });
    await assertFails(skipBatch.commit());

    // 3. Seed valid code for USER_A first
    await runFirstSubmitTransaction({
      db: dbA,
      uid: USER_A,
      email: USER_A_EMAIL,
      name: 'Alice',
      mode: 'before_exam',
    });

    // 4. Student tries to change their own base code/number
    await assertFails(
      updateDoc(doc(dbA, 'collegeDeciderCodes', USER_A), {
        beforeExamBaseCode: 'NSI27-BE-002',
        beforeExamNumber: 2,
        beforeExamLatestCode: 'NSI27-BE-002',
        updatedAt: serverTimestamp(),
      })
    );

    // 5. Student tries to burn counter using their existing immutable code doc
    const burnBatch = writeBatch(dbA);
    burnBatch.update(doc(dbA, 'collegeDeciderCounters', 'before_exam'), {
      lastIssued: 2,
      updatedAt: serverTimestamp(),
    });
    burnBatch.update(doc(dbA, 'collegeDeciderCodes', USER_A), {
      updatedAt: serverTimestamp(),
    });
    await assertFails(burnBatch.commit());

    // 6. Admin tries to modify base code / number
    await assertFails(
      updateDoc(doc(aDb, 'collegeDeciderCodes', USER_A), {
        beforeExamBaseCode: 'NSI27-BE-009',
        beforeExamNumber: 9,
        beforeExamLatestCode: 'NSI27-BE-009',
        updatedAt: serverTimestamp(),
      })
    );

    // 7. Admin tries to bump -ED-N alone without counsellingRequests applied update
    await assertFails(
      updateDoc(doc(aDb, 'collegeDeciderCodes', USER_A), {
        beforeExamEditCount: 1,
        beforeExamLatestCode: 'NSI27-BE-001-ED-1',
        updatedAt: serverTimestamp(),
      })
    );

    // 8. Admin tries to approve staged answers WITHOUT bumping collegeDeciderCodes
    await assertSucceeds(
      updateDoc(doc(dbA, 'counsellingRequests', `${USER_A}_before_exam`), {
        resubmitState: 'requested',
        resubmitRequestedAt: serverTimestamp(),
        pendingResubmitData: {
          studentName: 'Alice 2',
          counsellingCode: 'NSI27-BE-001',
          modeA: { homeState: 'Goa' },
          modeB: { category: 'General', marks: '140' },
          customOrderIds: null,
          stagedAt: serverTimestamp(),
        },
        resubmitOutcome: 'none',
        resubmitOutcomeAt: null,
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(aDb, 'counsellingRequests', `${USER_A}_before_exam`), {
        studentName: 'Alice 2',
        counsellingCode: 'NSI27-BE-001',
        status: 'pending',
        revisionNumber: 2,
        modeA: { homeState: 'Goa' },
        modeB: { category: 'General', marks: '140' },
        customOrderIds: null,
        adminCustomOrderIds: null,
        pendingResubmitData: null,
        previousRevisionSnapshot: {
          revisionNumber: 1,
          studentName: 'Alice',
          counsellingCode: 'NSI27-BE-001',
          modeA: { homeState: 'Kerala' },
          modeB: { category: 'General', marks: '140' },
          customOrderIds: null,
          archivedAt: serverTimestamp(),
        },
        resubmitState: 'none',
        resubmitRequestedAt: null,
        resubmitAllowedAt: null,
        resubmitOutcome: 'applied',
        resubmitOutcomeAt: serverTimestamp(),
        sentAt: null,
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('prevents students from creating, editing, or deleting other users codes, or deleting/recreating their own (Condition 5)', async () => {
    const dbA = studentDb(USER_A, USER_A_EMAIL);
    const dbB = studentDb(USER_B, USER_B_EMAIL);

    // Student A cannot create Student B's code doc
    const crossCreate = writeBatch(dbA);
    crossCreate.set(doc(dbA, 'collegeDeciderCounters', 'before_exam'), {
      mode: 'before_exam',
      lastIssued: 1,
      updatedAt: serverTimestamp(),
    });
    crossCreate.set(doc(dbA, 'collegeDeciderCodes', USER_B), {
      userId: USER_B,
      beforeExamBaseCode: 'NSI27-BE-001',
      beforeExamNumber: 1,
      beforeExamEditCount: 0,
      beforeExamLatestCode: 'NSI27-BE-001',
      updatedAt: serverTimestamp(),
    });
    await assertFails(crossCreate.commit());

    // Valid creation for Student B
    await runFirstSubmitTransaction({
      db: dbB,
      uid: USER_B,
      email: USER_B_EMAIL,
      name: 'Bob',
      mode: 'before_exam',
    });

    // Student A cannot edit or delete Student B's code doc
    await assertFails(
      updateDoc(doc(dbA, 'collegeDeciderCodes', USER_B), {
        beforeExamEditCount: 1,
        beforeExamLatestCode: 'NSI27-BE-001-ED-1',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(deleteDoc(doc(dbA, 'collegeDeciderCodes', USER_B)));

    // Student B cannot delete their own code doc (so cannot delete & recreate)
    await assertFails(deleteDoc(doc(dbB, 'collegeDeciderCodes', USER_B)));
  });

  it('validates exact formatting boundaries at 9, 10, 99, 100, 999, 1000, 9999, 10000 and ED-9/10/11 (Condition 6)', async () => {
    const boundaries = [9, 10, 99, 100, 999, 1000, 9999, 10000];
    const dbA = studentDb(USER_A, USER_A_EMAIL);

    for (const n of boundaries) {
      await testEnv.clearFirestore();
      await seedAccessAndConsent([USER_A]);
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        const db = ctx.firestore();
        await setDoc(doc(db, 'collegeDeciderCounters', 'before_exam'), {
          mode: 'before_exam',
          lastIssued: n - 1,
          updatedAt: Timestamp.now(),
        });
        await setDoc(doc(db, 'collegeDeciderCounters', 'after_exam'), {
          mode: 'after_exam',
          lastIssued: n - 1,
          updatedAt: Timestamp.now(),
        });
      });

      const be = await assertSucceeds(
        runFirstSubmitTransaction({
          db: dbA,
          uid: USER_A,
          email: USER_A_EMAIL,
          name: 'Alice',
          mode: 'before_exam',
        })
      );
      const ae = await assertSucceeds(
        runFirstSubmitTransaction({
          db: dbA,
          uid: USER_A,
          email: USER_A_EMAIL,
          name: 'Alice',
          mode: 'after_exam',
        })
      );
      assert.equal(be.code, formatBe(n));
      assert.equal(ae.code, formatAe(n));
    }

    // Wrong zero-padding rejected
    await testEnv.clearFirestore();
    await seedAccessAndConsent([USER_A]);
    const badPad = writeBatch(dbA);
    badPad.set(doc(dbA, 'collegeDeciderCounters', 'after_exam'), {
      mode: 'after_exam',
      lastIssued: 1,
      updatedAt: serverTimestamp(),
    });
    badPad.set(doc(dbA, 'collegeDeciderCodes', USER_A), {
      userId: USER_A,
      afterExamBaseCode: 'NSI27-AE-001',
      afterExamNumber: 1,
      afterExamEditCount: 0,
      afterExamLatestCode: 'NSI27-AE-001',
      updatedAt: serverTimestamp(),
    });
    await assertFails(badPad.commit());

    // ED-9 -> ED-10 -> ED-11 succeed
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'collegeDeciderCodes', USER_A), {
        userId: USER_A,
        beforeExamBaseCode: 'NSI27-BE-009',
        beforeExamNumber: 9,
        beforeExamEditCount: 9,
        beforeExamLatestCode: 'NSI27-BE-009-ED-9',
        updatedAt: Timestamp.now(),
      });
    });
    await assertSucceeds(
      updateDoc(doc(dbA, 'collegeDeciderCodes', USER_A), {
        beforeExamEditCount: 10,
        beforeExamLatestCode: 'NSI27-BE-009-ED-10',
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      updateDoc(doc(dbA, 'collegeDeciderCodes', USER_A), {
        beforeExamEditCount: 11,
        beforeExamLatestCode: 'NSI27-BE-009-ED-11',
        updatedAt: serverTimestamp(),
      })
    );
    // Zero-padded ED-012 rejected
    await assertFails(
      updateDoc(doc(dbA, 'collegeDeciderCodes', USER_A), {
        beforeExamEditCount: 12,
        beforeExamLatestCode: 'NSI27-BE-009-ED-012',
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('allows legacy users without a sequential code record to submit, retake, and be approved (Condition 7)', async () => {
    const dbA = studentDb(USER_A, USER_A_EMAIL);
    const aDb = adminDb();
    const reqId = `${USER_A}_after_exam`;

    // Seed old v1 request doc with legacy hash code and NO collegeDeciderCodes doc
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'counsellingRequests', reqId), {
        requestId: reqId,
        userId: USER_A,
        studentName: 'Legacy User',
        studentEmail: USER_A_EMAIL,
        mode: 'after_exam',
        counsellingCode: 'NSI27-LEG123',
        status: 'sent',
        revisionNumber: 1,
        modeA: { homeState: 'Bihar' },
        modeB: { category: 'General', marks: '120' },
        submittedAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
        sentAt: Timestamp.now(),
      });
    });

    // Legacy user stages updated answers
    await assertSucceeds(
      updateDoc(doc(dbA, 'counsellingRequests', reqId), {
        resubmitState: 'requested',
        resubmitRequestedAt: serverTimestamp(),
        pendingResubmitData: {
          studentName: 'Legacy User',
          counsellingCode: 'NSI27-LEG123',
          modeA: { homeState: 'Odisha' },
          modeB: { category: 'General', marks: '132' },
          customOrderIds: null,
          stagedAt: serverTimestamp(),
        },
        resubmitOutcome: 'none',
        resubmitOutcomeAt: null,
        updatedAt: serverTimestamp(),
      })
    );

    // Admin approves staged answers keeping legacy code intact
    const approved = await assertSucceeds(
      runAdminApproveStagedTransaction({ db: aDb, requestId: reqId, expectedRevision: 1 })
    );
    assert.equal(approved.applied, true);
    assert.equal(approved.code, 'NSI27-LEG123');
    assert.equal(approved.revisionNumber, 2);

    // Admin unlocks legacy user; Branch B1 retake succeeds keeping legacy code
    await assertSucceeds(
      updateDoc(doc(aDb, 'counsellingRequests', reqId), {
        resubmitState: 'allowed',
        resubmitAllowedAt: serverTimestamp(),
        resubmitOutcome: 'allowed',
        resubmitOutcomeAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      updateDoc(doc(dbA, 'counsellingRequests', reqId), {
        studentName: 'Legacy User Retake',
        studentEmail: USER_A_EMAIL,
        counsellingCode: 'NSI27-LEG123',
        status: 'pending',
        revisionNumber: 3,
        modeA: { homeState: 'West Bengal' },
        modeB: { category: 'General', marks: '140' },
        customOrderIds: null,
        adminCustomOrderIds: null,
        resubmitState: 'none',
        resubmitRequestedAt: null,
        resubmitAllowedAt: null,
        resubmitOutcome: 'none',
        resubmitOutcomeAt: null,
        pendingResubmitData: null,
        previousRevisionSnapshot: {
          revisionNumber: 2,
          studentName: 'Legacy User',
          counsellingCode: 'NSI27-LEG123',
          modeA: { homeState: 'Odisha' },
          modeB: { category: 'General', marks: '132' },
          customOrderIds: null,
          archivedAt: serverTimestamp(),
        },
        schemaVersion: 2,
        updatedAt: serverTimestamp(),
        sentAt: null,
      })
    );

    // Legacy user with a legacyCode-only collegeDeciderCodes doc gets sequential code & preserves legacyCode
    const dbB = studentDb(USER_B, USER_B_EMAIL);
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'collegeDeciderCodes', USER_B), {
        userId: USER_B,
        legacyCode: 'NSI27-OLD99',
        updatedAt: Timestamp.now(),
      });
    });
    const legacyB = await assertSucceeds(
      runFirstSubmitTransaction({
        db: dbB,
        uid: USER_B,
        email: USER_B_EMAIL,
        name: 'Legacy B',
        mode: 'before_exam',
      })
    );
    assert.equal(legacyB.code, 'NSI27-BE-001');
    const bCodeSnap = await getDoc(doc(dbB, 'collegeDeciderCodes', USER_B));
    assert.equal(bCodeSnap.data()?.legacyCode, 'NSI27-OLD99');
  });

  it('allows admin to save heroButtonsTheme with obsidian-blue-shimmer and rejects non-admin or invalid surfaces', async () => {
    const aDb = adminDb();
    const dbA = studentDb(USER_A, USER_A_EMAIL);
    const ref = doc(aDb, 'siteConfig', 'heroButtonsTheme');

    const validWideCards = {
      cardHeightPx: 130,
      cardMinWidthPx: 320,
      borderRadiusPx: 8,
      cards: {
        counselling: {
          title: 'Counselling Help',
          description: 'NSICGP Season 2 guides, free checklists & preference order support.',
          surfaceTheme: 'obsidian-blue-shimmer',
        },
        rankPredictor: {
          title: 'Rank Predictor',
          description: 'Estimate your IAT 2027 rank & safe IISER campus targets from marks.',
          surfaceTheme: 'obsidian-bento',
        },
        collegeSpace: {
          title: 'College Space',
          description: 'Free 10-degree workspace with roadmaps, CGPA tools & study links.',
          surfaceTheme: 'obsidian-bento',
        },
        videoGuides: {
          title: 'Video Guides',
          description: 'Curated IISER strategy, campus life & coding videos sorted by topic.',
          surfaceTheme: 'obsidian-bento',
        },
        noticeBoard: {
          title: 'Notice Board',
          description: 'Latest IISER admission dates, counselling alerts & official circulars.',
          surfaceTheme: 'obsidian-bento',
        },
      },
    };

    await assertSucceeds(
      setDoc(ref, {
        themeId: 'full-width-cards',
        institutePng: 'iisc',
        headlineMode: 'default',
        showHeadlineIiserLogos: true,
        wideCardsSettings: validWideCards,
        updatedBy: ADMIN_UID,
        updatedAt: serverTimestamp(),
      })
    );

    await assertFails(
      setDoc(ref, {
        themeId: 'full-width-cards',
        wideCardsSettings: {
          ...validWideCards,
          cards: {
            ...validWideCards.cards,
            counselling: {
              title: 'Counselling Help',
              description: 'Invalid surface test',
              surfaceTheme: 'unknown-theme',
            },
          },
        },
        updatedBy: ADMIN_UID,
        updatedAt: serverTimestamp(),
      })
    );

    await assertFails(
      setDoc(doc(dbA, 'siteConfig', 'heroButtonsTheme'), {
        themeId: 'full-width-cards',
        wideCardsSettings: validWideCards,
        updatedBy: USER_A,
        updatedAt: serverTimestamp(),
      })
    );
  });
});
