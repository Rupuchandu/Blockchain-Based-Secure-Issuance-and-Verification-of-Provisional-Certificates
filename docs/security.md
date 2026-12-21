# Security Architecture

- **Passwordless Authentication**: Single-use 256-bit random challenges stored as SHA-256 digests (`authentication_challenges`), verified atomically (`used_at IS NULL AND expires_at > NOW()`) against cryptographic presentations.
- **Session & CSRF Protection**: 256-bit session tokens stored hashed (`SHA-256`) in `sessions` and delivered via `HttpOnly; SameSite=Lax` cookies (`Secure` in production). State-changing requests verify a session-bound `X-CSRF-Token` header via `crypto.timingSafeEqual`.
- **Server-Side RBAC**: Enforced on every route via `authenticateSession`, `requireRole`, `requirePermission`, and ownership checks in controllers.
- **Canonical SHA-256 Hashing**: Deterministic recursive key-sorted canonicalization (`backend/src/utils/crypto.js`) hashes the exact credential claims (`credentialIdentifier`, `issuerDid`, `holderDid`, `schemaReference`, `credentialDefinitionReference`, `institutionName`, `studentName`, `rollNumber`, `registrationNumber`, `degree`, `branch`, `academicYear`, `graduationYear`, `cgpa`, `issuedAt`, `expiresAt`).
- **Immutability**: PostgreSQL triggers prevent `UPDATE` or `DELETE` on `audit_logs` and `failed_verification_logs`.
- **API Hardening**: `helmet`, strict origin `cors`, `express-rate-limit`, Zod schema validation, and parameterized `pg` SQL queries.
