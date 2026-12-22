const { describe, it, before } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

// Set test environment before loading app/env
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/certverify_test';
process.env.SESSION_SECRET = 'test_session_secret_32_characters_long_key';
process.env.CREDENTIAL_INTEGRATION_MODE = 'development_mock';
process.env.FRONTEND_URL = 'http://localhost:5173';

const db = require('../src/config/db');
const { sha256Hex, hashPassword } = require('../src/utils/crypto');

// Stateful in-memory PostgreSQL query stub for API, Auth, RBAC, and End-to-End Verification tests
function createMockPool() {
  const state = {
    roles: {
      ADMIN: { id: '11111111-1111-4111-8111-111111111111', role_name: 'ADMIN', description: 'Admin' },
      ISSUER: { id: '22222222-2222-4222-8222-222222222222', role_name: 'ISSUER', description: 'Issuer' },
      HOLDER: { id: '33333333-3333-4333-8333-333333333333', role_name: 'HOLDER', description: 'Holder' },
      VERIFIER: { id: '44444444-4444-4444-8444-444444444444', role_name: 'VERIFIER', description: 'Verifier' },
    },
    institution: {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      institution_name: 'National Institute of Technology',
      institution_code: 'NIT-001',
      address: 'Academic Campus',
      logo_reference: '',
      issuer_did: 'did:indy:bcovrin:test:DevIssuerNIT001Did987654321',
      status: 'ACTIVE',
    },
    users: [
      {
        id: '10000000-0000-4000-8000-000000000001',
        full_name: 'Test Admin',
        email: 'admin@nit.edu',
        password_hash: hashPassword('Admin@123'),
        did: 'did:indy:bcovrin:test:DevAdminDid000000000001',
        role_id: '11111111-1111-4111-8111-111111111111',
        role_name: 'ADMIN',
        institution_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        account_status: 'ACTIVE',
      },
      {
        id: '10000000-0000-4000-8000-000000000002',
        full_name: 'Test Issuer',
        email: 'issuer@nit.edu',
        did: 'did:indy:bcovrin:test:DevIssuerNIT001Did987654321',
        role_id: '22222222-2222-4222-8222-222222222222',
        role_name: 'ISSUER',
        institution_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        account_status: 'ACTIVE',
      },
      {
        id: '10000000-0000-4000-8000-000000000003',
        full_name: 'Aarav Patel',
        email: 'aarav@nit.edu',
        did: 'did:indy:bcovrin:test:DevHolderDid000000000003',
        role_id: '33333333-3333-4333-8333-333333333333',
        role_name: 'HOLDER',
        institution_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        account_status: 'ACTIVE',
      },
      {
        id: '10000000-0000-4000-8000-000000000004',
        full_name: 'Priya Nair',
        email: 'verifier@techcorp.example',
        did: 'did:indy:bcovrin:test:DevVerifierDid0000000004',
        role_id: '44444444-4444-4444-8444-444444444444',
        role_name: 'VERIFIER',
        institution_id: null,
        account_status: 'ACTIVE',
      },
    ],
    challenges: [],
    sessions: [],
    templates: [
      {
        id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        institution_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        created_by: '10000000-0000-4000-8000-000000000002',
        template_name: 'B.Tech Provisional Certificate',
        description: 'Standard template',
        template_configuration: {
          certificateTitle: 'Provisional Degree Certificate',
          institutionName: 'National Institute of Technology',
          institutionAddress: 'Academic Campus',
          issuerName: 'Test Issuer',
          issuerDesignation: 'Controller of Examinations',
          validityMonths: 12,
          description: 'Certified provisional completion of degree.',
        },
        version: 1,
        status: 'ACTIVE',
        updated_at: new Date().toISOString(),
      },
    ],
    credentials: [],
    shares: [],
    verificationLogs: [],
    failedLogs: [],
    blockchainRecords: [],
    auditLogs: [],
    notifications: [],
  };

  let seq = 1;
  const nextUuid = () => `00000000-0000-4000-8000-${String(seq++).padStart(12, '0')}`;

  async function mockQuery(text, params = []) {
    const sql = text.replace(/\s+/g, ' ').trim();

    if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') return { rows: [] };
    if (sql.startsWith('SELECT 1')) return { rows: [{ ok: 1 }] };

    if (sql.includes('INSERT INTO authentication_challenges')) {
      const rec = {
        id: nextUuid(),
        challenge_hash: params[0],
        request_reference: params[1],
        intended_role: params[2],
        expires_at: params[3],
        used_at: null,
        created_at: new Date(),
      };
      state.challenges.push(rec);
      return { rows: [rec] };
    }

    if (sql.includes('UPDATE authentication_challenges SET used_at')) {
      const [challengeHash, intendedRole] = params;
      const found = state.challenges.find(
        (c) =>
          c.challenge_hash === challengeHash &&
          c.intended_role === intendedRole &&
          !c.used_at &&
          new Date(c.expires_at).getTime() > Date.now()
      );
      if (!found) return { rows: [] };
      found.used_at = new Date();
      return { rows: [found] };
    }

    if (sql.includes('FROM users u JOIN roles r ON r.id = u.role_id') && sql.includes('WHERE u.did = $1 AND r.role_name = $2')) {
      const u = state.users.find((x) => x.did === params[0] && x.role_name === params[1]);
      return { rows: u ? [{ ...u, institution_name: state.institution.institution_name }] : [] };
    }

    if (sql.includes('WHERE LOWER(u.email) = LOWER($1) AND r.role_name = \'ADMIN\'')) {
      const u = state.users.find(
        (x) => x.email.toLowerCase() === String(params[0]).toLowerCase() && x.role_name === 'ADMIN'
      );
      return { rows: u ? [{ ...u, institution_name: state.institution.institution_name }] : [] };
    }

    if (sql.includes('WHERE LOWER(u.email) = LOWER($1) AND r.role_name = $2')) {
      const u = state.users.find(
        (x) => x.email.toLowerCase() === String(params[0]).toLowerCase() && x.role_name === params[1]
      );
      return { rows: u ? [{ ...u, institution_name: state.institution.institution_name }] : [] };
    }

    if (sql.includes('WHERE LOWER(u.email) = LOWER($1) AND r.role_name = \'VERIFIER\'')) {
      const u = state.users.find(
        (x) => x.email.toLowerCase() === String(params[0]).toLowerCase() && x.role_name === 'VERIFIER'
      );
      return { rows: u ? [{ ...u, institution_name: null }] : [] };
    }

    if (sql.includes("SELECT id FROM roles WHERE role_name = 'VERIFIER'")) {
      return { rows: [{ id: state.roles.VERIFIER.id }] };
    }

    if (sql.includes('INSERT INTO users (full_name, email, role_id, institution_id, account_status, password_hash)')) {
      const created = {
        id: nextUuid(),
        full_name: params[0],
        email: params[1],
        did: null,
        role_id: params[2],
        role_name: 'VERIFIER',
        institution_id: null,
        account_status: 'PENDING',
        password_hash: params[3],
        created_at: new Date(),
      };
      state.users.push(created);
      return { rows: [created] };
    }

    if (sql.includes('INSERT INTO verifier_profiles')) {
      return { rows: [{ id: nextUuid() }] };
    }

    if (sql.includes('UPDATE verifier_profiles')) {
      return { rows: [] };
    }

    if (sql.includes('SELECT u.id FROM users u JOIN roles r ON r.id = u.role_id WHERE r.role_name = \'ADMIN\'')) {
      return { rows: state.users.filter((u) => u.role_name === 'ADMIN' && u.account_status === 'ACTIVE').map((u) => ({ id: u.id })) };
    }

    if (sql.includes('UPDATE users SET account_status = $2')) {
      const u = state.users.find((x) => x.id === params[0]);
      if (u) u.account_status = params[1];
      return { rows: u ? [{ id: u.id }] : [] };
    }

    if (sql.includes('FROM users u JOIN roles r ON r.id = u.role_id') && sql.includes('WHERE LOWER(u.email) = LOWER($1)')) {
      const u = state.users.find((x) => x.email.toLowerCase() === String(params[0]).toLowerCase());
      return { rows: u ? [u] : [] };
    }

    if (sql.includes('FROM users u JOIN roles r ON r.id = u.role_id') && sql.includes('WHERE u.id = $1')) {
      const u = state.users.find((x) => x.id === params[0]);
      return { rows: u ? [{ ...u, institution_name: state.institution.institution_name }] : [] };
    }

    if (sql.includes('UPDATE users SET last_login_at')) return { rows: [] };

    if (sql.includes('INSERT INTO sessions')) {
      const s = {
        id: nextUuid(),
        session_token_hash: params[0],
        user_id: params[1],
        csrf_token_hash: params[2],
        expires_at: params[3],
        created_at: new Date(),
        revoked_at: null,
      };
      state.sessions.push(s);
      return { rows: [s] };
    }

    if (sql.includes('FROM sessions s JOIN users u')) {
      const s = state.sessions.find(
        (x) =>
          x.session_token_hash === params[0] &&
          !x.revoked_at &&
          new Date(x.expires_at).getTime() > Date.now()
      );
      if (!s) return { rows: [] };
      const u = state.users.find((x) => x.id === s.user_id);
      return {
        rows: [
          {
            session_id: s.id,
            user_id: u.id,
            csrf_token_hash: s.csrf_token_hash,
            expires_at: s.expires_at,
            full_name: u.full_name,
            email: u.email,
            did: u.did,
            role_id: u.role_id,
            role_name: u.role_name,
            institution_id: u.institution_id,
            account_status: u.account_status,
          },
        ],
      };
    }

    if (sql.includes('UPDATE sessions SET revoked_at')) return { rows: [] };

    if (sql.includes('INSERT INTO audit_logs')) {
      const rec = { id: nextUuid(), user_id: params[0], action: params[1], resource_type: params[2], created_at: new Date() };
      state.auditLogs.push(rec);
      return { rows: [rec] };
    }

    if (sql.includes('INSERT INTO notifications')) {
      const rec = { id: nextUuid(), user_id: params[0], title: params[1], message: params[2], is_read: false };
      state.notifications.push(rec);
      return { rows: [rec] };
    }

    if (sql.includes('FROM certificate_templates ct') && sql.includes('WHERE ct.id = $1')) {
      const t = state.templates.find((x) => x.id === params[0]);
      return { rows: t ? [{ ...t, institution_name: state.institution.institution_name }] : [] };
    }

    if (sql.includes('SELECT * FROM institutions WHERE id = $1')) {
      return { rows: state.institution.id === params[0] ? [state.institution] : [] };
    }

    if (sql.includes('SELECT id FROM credentials WHERE idempotency_key = $1')) {
      const c = state.credentials.find((x) => x.idempotency_key === params[0]);
      return { rows: c ? [{ id: c.id }] : [] };
    }

    if (sql.includes('INSERT INTO credentials')) {
      const rec = {
        id: nextUuid(),
        credential_identifier: params[0],
        template_id: params[1],
        template_version: params[2],
        issuer_id: params[3],
        holder_id: params[4],
        institution_id: params[5],
        issuer_did: params[6],
        schema_reference: params[7],
        credential_definition_reference: params[8],
        credential_hash: params[9],
        credential_reference: params[10],
        credential_claims: JSON.parse(params[11]),
        template_snapshot: JSON.parse(params[12]),
        idempotency_key: params[13],
        issued_at: params[14],
        expires_at: params[15],
        credential_status: params[16],
        delivery_status: params[17],
        created_at: new Date(),
      };
      state.credentials.push(rec);
      return { rows: [{ id: rec.id }] };
    }

    if (sql.includes('UPDATE credentials SET credential_reference')) {
      const c = state.credentials.find((x) => x.id === params[0]);
      if (c) {
        c.credential_reference = params[1] || c.credential_reference;
        c.schema_reference = params[2] || c.schema_reference;
        c.credential_definition_reference = params[3] || c.credential_definition_reference;
        c.credential_hash = params[4] || c.credential_hash;
        if (params[5]) c.credential_claims = JSON.parse(params[5]);
        c.credential_status = params[6];
        c.delivery_status = params[7];
      }
      return { rows: [] };
    }

    if (sql.includes('UPDATE sessions SET csrf_token_hash')) {
      const s = state.sessions.find((x) => x.id === params[0]);
      if (s) s.csrf_token_hash = params[1];
      return { rows: [] };
    }

    if (sql.includes('UPDATE credentials SET credential_status = \'REVOKED\'')) {
      const c = state.credentials.find((x) => x.id === params[0]);
      if (c) c.credential_status = 'REVOKED';
      return { rows: [] };
    }

    if (sql.includes('FROM credentials c JOIN users u_issuer') && sql.includes('WHERE c.credential_identifier = $1')) {
      const c = state.credentials.find((x) => x.credential_identifier === params[0]);
      if (!c) return { rows: [] };
      const holder = state.users.find((u) => u.id === c.holder_id);
      const issuer = state.users.find((u) => u.id === c.issuer_id);
      const tpl = state.templates.find((t) => t.id === c.template_id);
      return {
        rows: [
          {
            ...c,
            issuer_name: issuer?.full_name,
            holder_name: holder?.full_name,
            holder_did: holder?.did,
            institution_name: state.institution.institution_name,
            institution_address: state.institution.address,
            template_name: tpl?.template_name,
          },
        ],
      };
    }

    if (sql.includes('FROM credentials c JOIN users u_issuer') && sql.includes('WHERE c.id = $1')) {
      const c = state.credentials.find((x) => x.id === params[0]);
      if (!c) return { rows: [] };
      const holder = state.users.find((u) => u.id === c.holder_id);
      const issuer = state.users.find((u) => u.id === c.issuer_id);
      const tpl = state.templates.find((t) => t.id === c.template_id);
      return {
        rows: [
          {
            ...c,
            issuer_name: issuer?.full_name,
            holder_name: holder?.full_name,
            holder_did: holder?.did,
            institution_name: state.institution.institution_name,
            institution_address: state.institution.address,
            template_name: tpl?.template_name,
          },
        ],
      };
    }

    if (sql.includes('INSERT INTO blockchain_records')) {
      const br = {
        id: nextUuid(),
        credential_id: params[0],
        operation_type: params[1],
        network_name: params[2],
        ledger_reference: params[3],
        operation_status: params[4],
        created_at: new Date(),
      };
      state.blockchainRecords.push(br);
      return { rows: [br] };
    }

    if (sql.includes('INSERT INTO credential_shares')) {
      const s = {
        id: nextUuid(),
        credential_id: params[0],
        holder_id: params[1],
        token_hash: params[2],
        sharing_method: params[3],
        expires_at: params[4],
        is_active: true,
        created_at: new Date(),
      };
      state.shares.push(s);
      return { rows: [s] };
    }

    if (sql.includes('FROM credential_shares cs JOIN credentials c') && sql.includes('WHERE cs.token_hash = $1')) {
      const s = state.shares.find((x) => x.token_hash === params[0]);
      if (!s) return { rows: [] };
      const c = state.credentials.find((x) => x.id === s.credential_id);
      return { rows: [{ ...s, credential_identifier: c?.credential_identifier, credential_status: c?.credential_status }] };
    }

    if (sql.includes('INSERT INTO verification_logs')) {
      const vl = {
        id: nextUuid(),
        credential_id: params[0],
        verifier_id: params[1],
        verification_method: params[2],
        verification_status: params[3],
        signature_status: params[4],
        integrity_status: params[5],
        expiration_status: params[6],
        revocation_status: params[7],
        failure_reason: params[8],
        verified_at: new Date().toISOString(),
      };
      state.verificationLogs.push(vl);
      return { rows: [vl] };
    }

    if (sql.includes('INSERT INTO failed_verification_logs')) {
      const fl = {
        id: nextUuid(),
        verification_log_id: params[0],
        credential_id: params[1],
        verifier_id: params[2],
        failure_reason: params[3],
        failure_category: params[4],
        correlation_id: nextUuid(),
        created_at: new Date().toISOString(),
      };
      state.failedLogs.push(fl);
      return { rows: [fl] };
    }

    if (sql.includes('FROM failed_verification_logs fvl')) {
      if (sql.includes('COUNT(*)::int AS total')) return { rows: [{ total: state.failedLogs.length }] };
      if (sql.includes('HAVING COUNT(*) >= 2')) return { rows: [] };
      return { rows: state.failedLogs };
    }

    return { rows: [] };
  }

  return {
    state,
    query: mockQuery,
    connect: async () => ({
      query: mockQuery,
      release: () => {},
    }),
    end: async () => {},
  };
}

let app;
let mockPool;

async function loginAs(role, email) {
  const challengeRes = await request(app).post('/api/v1/auth/challenge').send({ intendedRole: role });
  assert.equal(challengeRes.status, 200);
  const { challenge, requestReference } = challengeRes.body.data;

  const signRes = await request(app).post('/api/v1/auth/dev-wallet-sign').send({
    email,
    intendedRole: role,
    challenge,
    requestReference,
  });
  assert.equal(signRes.status, 200);

  const verifyRes = await request(app).post('/api/v1/auth/verify-proof').send({
    challenge,
    requestReference,
    intendedRole: role,
    presentation: signRes.body.data.presentation,
  });
  assert.equal(verifyRes.status, 200);

  return {
    cookie: verifyRes.headers['set-cookie'],
    csrfToken: verifyRes.body.data.csrfToken,
    user: verifyRes.body.data.user,
  };
}

describe('End-to-End API, Auth, RBAC & Verification Workflow (Mocked DB)', () => {
  before(() => {
    mockPool = createMockPool();
    db.setPool(mockPool);
    app = require('../src/app');
  });

  it('GET /api/v1/health returns healthy response', async () => {
    const res = await request(app).get('/api/v1/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
  });

  it('rejects unauthenticated access to protected routes with 401', async () => {
    const res = await request(app).get('/api/v1/users');
    assert.equal(res.status, 401);
  });

  it('prevents challenge replay attacks on passwordless login', async () => {
    const ch = await request(app).post('/api/v1/auth/challenge').send({ intendedRole: 'ADMIN' });
    const { challenge, requestReference } = ch.body.data;

    const sign = await request(app).post('/api/v1/auth/dev-wallet-sign').send({
      email: 'admin@nit.edu',
      intendedRole: 'ADMIN',
      challenge,
      requestReference,
    });

    const first = await request(app).post('/api/v1/auth/verify-proof').send({
      challenge,
      requestReference,
      intendedRole: 'ADMIN',
      presentation: sign.body.data.presentation,
    });
    assert.equal(first.status, 200);

    const replay = await request(app).post('/api/v1/auth/verify-proof').send({
      challenge,
      requestReference,
      intendedRole: 'ADMIN',
      presentation: sign.body.data.presentation,
    });
    assert.equal(replay.status, 401);
  });

  it('authenticates ADMIN with email/password and rejects invalid password', async () => {
    const bad = await request(app)
      .post('/api/v1/auth/admin-login')
      .send({ email: 'admin@nit.edu', password: 'WrongPassword!' });
    assert.equal(bad.status, 401);

    const oldAdmin = await request(app)
      .post('/api/v1/auth/admin-login')
      .send({ email: 'admin@gmail.com', password: 'Admin@123' });
    assert.equal(oldAdmin.status, 401);

    const ok = await request(app)
      .post('/api/v1/auth/admin-login')
      .send({ email: 'admin@nit.edu', password: 'Admin@123' });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.data.user.email, 'admin@nit.edu');
    assert.equal(ok.body.data.user.role, 'ADMIN');
    assert.equal(ok.body.data.user.password_hash, undefined);
    assert.ok(ok.headers['set-cookie'][0].includes('HttpOnly'));
  });

  it('requires admin approval before newly registered verifiers can log in with email/password', async () => {
    const mismatch = await request(app).post('/api/v1/auth/verifier/register').send({
      fullName: 'New Verifier',
      email: 'new.verifier@company.example',
      mobileNumber: '9876543210',
      organizationName: 'Acme Corp',
      organizationType: 'Employer / Company',
      designation: 'HR Lead',
      password: 'Password@123',
      confirmPassword: 'DifferentPassword',
    });
    assert.equal(mismatch.status, 400);

    const badMobile = await request(app).post('/api/v1/auth/verifier/register').send({
      fullName: 'New Verifier',
      email: 'new.verifier@company.example',
      mobileNumber: '12345',
      organizationName: 'Acme Corp',
      organizationType: 'Employer / Company',
      designation: 'HR Lead',
      password: 'Password@123',
      confirmPassword: 'Password@123',
    });
    assert.equal(badMobile.status, 400);

    const reg = await request(app).post('/api/v1/auth/verifier/register').send({
      fullName: 'New Verifier',
      email: 'new.verifier@company.example',
      mobileNumber: '9876543210',
      organizationName: 'Acme Corp',
      organizationType: 'Employer / Company',
      designation: 'HR Lead',
      organizationAddress: 'Hyderabad',
      organizationWebsite: 'https://acme.example',
      password: 'Password@123',
      confirmPassword: 'Password@123',
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.body.data.user.accountStatus, 'PENDING');
    const newVerifierId = reg.body.data.user.id;

    // Login blocked while PENDING
    const pendingLogin = await request(app)
      .post('/api/v1/auth/verifier-login')
      .send({ email: 'new.verifier@company.example', password: 'Password@123' });
    assert.equal(pendingLogin.status, 403);
    assert.equal(pendingLogin.body.error.code, 'ACCOUNT_PENDING_APPROVAL');

    // Admin approves account
    const adminAuth = await loginAs('ADMIN', 'admin@nit.edu');
    const approve = await request(app)
      .patch(`/api/v1/users/${newVerifierId}/status`)
      .set('Cookie', adminAuth.cookie)
      .set('X-CSRF-Token', adminAuth.csrfToken)
      .send({ accountStatus: 'ACTIVE' });
    assert.equal(approve.status, 200);

    // Login now succeeds with email/password
    const approvedLogin = await request(app)
      .post('/api/v1/auth/verifier-login')
      .send({ email: 'new.verifier@company.example', password: 'Password@123' });
    assert.equal(approvedLogin.status, 200);
    assert.equal(approvedLogin.body.data.user.role, 'VERIFIER');
  });

  it('rejects non-12-digit Aadhaar numbers on credential issuance', async () => {
    const issuerAuth = await loginAs('ISSUER', 'issuer@nit.edu');
    const bad = await request(app)
      .post('/api/v1/credentials/issue')
      .set('Cookie', issuerAuth.cookie)
      .set('X-CSRF-Token', issuerAuth.csrfToken)
      .send({
        templateId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        holderId: '10000000-0000-4000-8000-000000000003',
        studentName: 'Aarav Patel',
        rollNumber: '2022CS1042',
        registrationNumber: 'REG-2022-88410',
        degree: 'B.Tech',
        branch: 'CSE',
        academicYear: '2022-2026',
        graduationYear: 2026,
        cgpa: 9.18,
        aadhaarNumber: '12345',
      });
    assert.equal(bad.status, 400);
  });

  it('validates email + role before issuing QR login challenge for Issuer, Holder, and Verifier', async () => {
    const missing = await request(app)
      .post('/api/v1/auth/check-email')
      .send({ email: 'unknown@example.com', intendedRole: 'ISSUER' });
    assert.equal(missing.status, 401);

    const wrongRole = await request(app)
      .post('/api/v1/auth/check-email')
      .send({ email: 'issuer@nit.edu', intendedRole: 'HOLDER' });
    assert.equal(wrongRole.status, 401);

    const ok = await request(app)
      .post('/api/v1/auth/check-email')
      .send({ email: 'issuer@nit.edu', intendedRole: 'ISSUER' });
    assert.equal(ok.status, 200);
    assert.ok(ok.body.data.challenge);
    assert.ok(ok.body.data.requestReference);
  });

  it('enforces RBAC: Admin cannot issue credentials, Holder cannot view Admin logs, CSRF is enforced', async () => {
    const adminAuth = await loginAs('ADMIN', 'admin@nit.edu');
    const holderAuth = await loginAs('HOLDER', 'aarav@nit.edu');

    // CSRF check
    const missingCsrf = await request(app)
      .post('/api/v1/credentials/issue')
      .set('Cookie', adminAuth.cookie)
      .send({});
    assert.equal(missingCsrf.status, 403);

    // Admin blocked from issuing credentials
    const adminIssue = await request(app)
      .post('/api/v1/credentials/issue')
      .set('Cookie', adminAuth.cookie)
      .set('X-CSRF-Token', adminAuth.csrfToken)
      .send({
        templateId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        holderId: '10000000-0000-4000-8000-000000000003',
        studentName: 'Aarav Patel',
        rollNumber: '2022CS1042',
        registrationNumber: 'REG-2022-88410',
        degree: 'B.Tech',
        branch: 'CSE',
        academicYear: '2022-2026',
        graduationYear: 2026,
        cgpa: 9.18,
      });
    assert.equal(adminIssue.status, 403);

    // Holder blocked from failed verification logs
    const holderLogs = await request(app)
      .get('/api/v1/logs/failed-verifications')
      .set('Cookie', holderAuth.cookie);
    assert.equal(holderLogs.status, 403);
  });

  it('executes full Issuance -> Holder Share -> Verifier Deep Link Valid -> Revocation -> Failed Verification Flow', async () => {
    const issuerAuth = await loginAs('ISSUER', 'issuer@nit.edu');
    const holderAuth = await loginAs('HOLDER', 'aarav@nit.edu');
    const verifierAuth = await loginAs('VERIFIER', 'verifier@techcorp.example');
    const adminAuth = await loginAs('ADMIN', 'admin@nit.edu');

    // 1. Issuer issues certificate
    const issueRes = await request(app)
      .post('/api/v1/credentials/issue')
      .set('Cookie', issuerAuth.cookie)
      .set('X-CSRF-Token', issuerAuth.csrfToken)
      .send({
        templateId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        holderId: '10000000-0000-4000-8000-000000000003',
        studentName: 'Aarav Patel',
        rollNumber: '2022CS1042',
        registrationNumber: 'REG-2022-88410',
        degree: 'Bachelor of Technology',
        branch: 'Computer Science & Engineering',
        academicYear: '2022-2026',
        graduationYear: 2026,
        cgpa: 9.18,
      });
    assert.equal(issueRes.status, 201);
    const cred = issueRes.body.data.credential;
    assert.ok(cred.credential_identifier.startsWith('CERT-'));

    // 2. Holder generates deep link share
    const shareRes = await request(app)
      .post(`/api/v1/holder/credentials/${cred.id}/share`)
      .set('Cookie', holderAuth.cookie)
      .set('X-CSRF-Token', holderAuth.csrfToken)
      .send({ sharingMethod: 'DEEP_LINK', expiresInMinutes: 60 });
    assert.equal(shareRes.status, 201);
    const shareToken = shareRes.body.data.shareToken;

    // 3. Verifier verifies via deep link -> VALID
    const verifyValid = await request(app)
      .post('/api/v1/verification/link')
      .set('Cookie', verifierAuth.cookie)
      .set('X-CSRF-Token', verifierAuth.csrfToken)
      .send({ token: shareToken });
    assert.equal(verifyValid.status, 200);
    assert.equal(verifyValid.body.data.verificationStatus, 'VALID');
    assert.equal(verifyValid.body.data.signatureStatus, 'VALID');
    assert.equal(verifyValid.body.data.integrityStatus, 'VALID');

    // 4. Issuer revokes credential
    const revokeRes = await request(app)
      .post(`/api/v1/credentials/${cred.id}/revoke`)
      .set('Cookie', issuerAuth.cookie)
      .set('X-CSRF-Token', issuerAuth.csrfToken)
      .send({ reason: 'Test revocation' });
    assert.equal(revokeRes.status, 200);

    // 5. Verifier re-verifies -> INVALID_REVOKED + automatically logged in failed_verification_logs
    const verifyRevoked = await request(app)
      .post('/api/v1/verification/link')
      .set('Cookie', verifierAuth.cookie)
      .set('X-CSRF-Token', verifierAuth.csrfToken)
      .send({ token: shareToken });
    assert.equal(verifyRevoked.status, 200);
    assert.equal(verifyRevoked.body.data.verificationStatus, 'INVALID_REVOKED');
    assert.equal(verifyRevoked.body.data.revocationStatus, 'REVOKED');

    // 6. Admin checks failed verification logs
    const failedLogsRes = await request(app)
      .get('/api/v1/logs/failed-verifications')
      .set('Cookie', adminAuth.cookie);
    assert.equal(failedLogsRes.status, 200);
    assert.ok(failedLogsRes.body.data.total >= 1);

    // 7. Revoked certificate is removed from Holder's portal & Quick View (404), Issuer can still download PDF (200), Verifier is blocked (403)
    const holderListAfterRevoke = await request(app)
      .get('/api/v1/holder/credentials')
      .set('Cookie', holderAuth.cookie);
    assert.equal(holderListAfterRevoke.status, 200);
    assert.equal(holderListAfterRevoke.body.data.items.some((i) => i.id === cred.id), false);

    const holderRevokedPdf = await request(app)
      .get(`/api/v1/credentials/${cred.id}/download`)
      .set('Cookie', holderAuth.cookie);
    assert.equal(holderRevokedPdf.status, 404);

    const issuerPdfRes = await request(app)
      .get(`/api/v1/credentials/${cred.id}/download`)
      .set('Cookie', issuerAuth.cookie);
    assert.equal(issuerPdfRes.status, 200);
    assert.ok(issuerPdfRes.headers['content-type'].includes('application/pdf'));

    const verifierPdfBlocked = await request(app)
      .get(`/api/v1/credentials/${cred.id}/download`)
      .set('Cookie', verifierAuth.cookie);
    assert.equal(verifierPdfBlocked.status, 403);

    // 8. Tampered claims trigger INVALID_TAMPERED
    const tamperedVerify = await request(app)
      .post('/api/v1/verification/presentation')
      .set('Cookie', verifierAuth.cookie)
      .set('X-CSRF-Token', verifierAuth.csrfToken)
      .send({
        credentialIdentifier: cred.credential_identifier,
        claimsOverride: { ...cred.credential_claims, cgpa: '10.00' },
      });
    assert.equal(tamperedVerify.status, 200);
    assert.equal(tamperedVerify.body.data.verificationStatus, 'INVALID_TAMPERED');
    assert.equal(tamperedVerify.body.data.integrityStatus, 'INVALID');

    // 9. Session restore rotates CSRF token via sessionRepository and logout clears session
    const sessionRes = await request(app)
      .get('/api/v1/auth/session')
      .set('Cookie', holderAuth.cookie);
    assert.equal(sessionRes.status, 200);
    assert.equal(sessionRes.body.data.authenticated, true);
    assert.ok(sessionRes.body.data.csrfToken);

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', holderAuth.cookie)
      .set('X-CSRF-Token', sessionRes.body.data.csrfToken)
      .send({});
    assert.equal(logoutRes.status, 200);
  });

  it('rejects forged publicKeyPem in dev_mock credential verification', async () => {
    const crypto = require('node:crypto');
    const issuerAuth = await loginAs('ISSUER', 'issuer@nit.edu');
    const verifierAuth = await loginAs('VERIFIER', 'verifier@techcorp.example');

    const issueRes = await request(app)
      .post('/api/v1/credentials/issue')
      .set('Cookie', issuerAuth.cookie)
      .set('X-CSRF-Token', issuerAuth.csrfToken)
      .send({
        templateId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        holderId: '10000000-0000-4000-8000-000000000003',
        studentName: 'Aarav Patel',
        rollNumber: '2022CS1042',
        registrationNumber: 'REG-2022-88410',
        degree: 'Bachelor of Technology',
        branch: 'Computer Science & Engineering',
        academicYear: '2022-2026',
        graduationYear: 2026,
        cgpa: 9.18,
      });
    assert.equal(issueRes.status, 201);
    const cred = issueRes.body.data.credential;

    const { publicKey: roguePub, privateKey: roguePriv } = crypto.generateKeyPairSync('ed25519');
    const forgedSig = crypto.sign(null, Buffer.from('forged', 'utf8'), roguePriv).toString('base64');

    const verifyForged = await request(app)
      .post('/api/v1/verification/presentation')
      .set('Cookie', verifierAuth.cookie)
      .set('X-CSRF-Token', verifierAuth.csrfToken)
      .send({
        credentialIdentifier: cred.credential_identifier,
        presentedProof: {
          type: 'IndyAnonCredsSimulatedEd25519',
          signatureValue: forgedSig,
          publicKeyPem: roguePub.export({ type: 'spki', format: 'pem' }),
        },
      });
    assert.equal(verifyForged.status, 200);
    assert.equal(verifyForged.body.data.verificationStatus, 'INVALID_INVALID_PROOF');
    assert.equal(verifyForged.body.data.signatureStatus, 'INVALID');
  });

  it('rejects unknown credential identifiers with INVALID_NOT_FOUND', async () => {
    const verifierAuth = await loginAs('VERIFIER', 'verifier@techcorp.example');
    const res = await request(app)
      .post('/api/v1/verification/presentation')
      .set('Cookie', verifierAuth.cookie)
      .set('X-CSRF-Token', verifierAuth.csrfToken)
      .send({ credentialIdentifier: 'CERT-9999-DOESNOTEXIST' });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.verificationStatus, 'INVALID_NOT_FOUND');
  });
});
