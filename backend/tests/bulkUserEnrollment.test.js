const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { getBulkUserPayload } = require('../src/controllers/userController');
const { bulkUsersSchema } = require('../src/validators/schemas');

describe('Bulk user enrollment validation', () => {
  it('accepts standard role records with password and normalizes an empty optional DID', () => {
    const result = getBulkUserPayload(
      { fullName: 'Alex Holder', email: 'alex@example.edu', password: 'Password123!', did: '' },
      'VERIFIER',
      null
    );

    assert.equal(result.error, undefined);
    assert.equal(result.user.did, null);
    assert.equal(result.user.roleName, 'VERIFIER');
    assert.equal(result.user.password, 'Password123!');
  });

  it('requires a password of at least 8 characters for all roles', () => {
    const missing = getBulkUserPayload({ fullName: 'Alex Admin', email: 'alex@example.edu', did: '' }, 'ADMIN', null);
    assert.ok(missing.error.some((issue) => issue.path === 'password'));

    const short = getBulkUserPayload(
      { fullName: 'Alex Issuer', email: 'issuer@example.edu', password: '123', did: '' },
      'ISSUER',
      null
    );
    assert.ok(short.error.some((issue) => issue.path === 'password'));
  });

  it('requires all student profile fields for holder enrollment', () => {
    const result = getBulkUserPayload(
      { fullName: 'Alex Holder', email: 'alex@example.edu', studentProfile: { cgpa: '' } },
      'HOLDER',
      'institution-id'
    );

    assert.ok(result.error.some((issue) => issue.path === 'studentProfile.cgpa'));
  });

  it('rejects holder enrollment when no institution is configured', () => {
    const result = getBulkUserPayload({
      fullName: 'Alex Holder',
      email: 'alex@example.edu',
      password: 'Password123!',
      studentProfile: {
        rollNumber: 'R-100',
        registrationNumber: 'REG-100',
        degree: 'B.Tech',
        branch: 'Computer Science',
        academicYear: '2022-2026',
        graduationYear: 2026,
        cgpa: 8.5,
      },
    }, 'HOLDER', null);

    assert.ok(result.error.some((issue) => issue.path === 'studentProfile'));
  });

  it('limits bulk request size and accepts only known roles', () => {
    assert.equal(bulkUsersSchema.safeParse({ roleName: 'ADMIN', users: [{ fullName: 'A' }] }).success, true);
    assert.equal(bulkUsersSchema.safeParse({ roleName: 'ROOT', users: [{ fullName: 'A' }] }).success, false);
    assert.equal(bulkUsersSchema.safeParse({ roleName: 'ADMIN', users: Array(501).fill({}) }).success, false);
  });

  it('accepts Excel numeric roll/registration numbers and single-digit IDs for holders', () => {
    const result = getBulkUserPayload({
      fullName: 'Vallepu Vamsi',
      email: 'vamsivallepu456@gmail.com',
      password: 'holder@123',
      did: '',
      studentProfile: {
        rollNumber: 63,
        registrationNumber: 1,
        degree: 'B.Tech',
        branch: 'CSE-AIML',
        academicYear: '4 year',
        graduationYear: 2027,
        cgpa: 9,
      },
    }, 'HOLDER', 'institution-id');

    assert.equal(result.error, undefined);
    assert.equal(result.user.studentProfile.rollNumber, '63');
    assert.equal(result.user.studentProfile.registrationNumber, '1');
    assert.equal(result.user.studentProfile.graduationYear, 2027);
    assert.equal(result.user.studentProfile.cgpa, 9);
  });
});
