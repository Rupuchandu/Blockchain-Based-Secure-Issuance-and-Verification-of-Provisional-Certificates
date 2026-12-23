const readline = require('readline');
const { env } = require('../config/env');
const idsService = require('../services/blockchain/idsService');

const schemaAttributes = idsService.PROVISIONAL_SCHEMA_ATTRIBUTES;

function confirmImmutableSetup() {
  const prompt = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    prompt.question(
      `This will publish an immutable e-IDStack ${env.idsSchemaId ? 'credential definition' : 'schema and credential definition'}. Type "yes" to continue: `,
      (answer) => {
        prompt.close();
        resolve(answer.trim().toLowerCase() === 'yes');
      }
    );
  });
}

async function setupCredentialProfile() {
  if (!env.idsApiBaseUrl || !env.idsApiKey) {
    throw new Error('IDS_API_BASE_URL and IDS_API_KEY must be configured in backend/.env.');
  }
  if (env.idsCredentialDefinitionId) {
    throw new Error('IDS_CREDENTIAL_DEFINITION_ID is already configured; no new immutable profile will be created.');
  }

  const identity = await idsService.getApiIdentity();
  const scopes = Array.isArray(identity.scopes)
    ? identity.scopes.join(' ')
    : String(identity.scopes || '');
  if (!/\bissuance\b/i.test(scopes)) {
    throw new Error('The e-IDStack API key does not report the required issuance scope.');
  }

  if (!(await confirmImmutableSetup())) {
    console.log('e-IDStack profile setup cancelled.');
    return;
  }

  let schemaId = env.idsSchemaId;
  if (!schemaId) {
    const schema = await idsService.createCredentialSchema({
      name: 'ProvisionalAcademicCertificate',
      version: '1.0.0',
      attributes: schemaAttributes,
    });
    schemaId = schema.schemaId || schema.id;
    if (!schemaId) {
      throw new Error('e-IDStack did not return a schemaId; inspect the tenant before retrying setup.');
    }
    console.log(`Schema created. Set IDS_SCHEMA_ID=${schemaId} in backend/.env before issuing credentials.`);
  }

  const credentialDefinition = await idsService.createCredentialDefinition({ schemaId });
  const credentialDefinitionId = credentialDefinition.credentialDefinitionId || credentialDefinition.id;
  if (!credentialDefinitionId) {
    throw new Error(
      `Schema ${schemaId} was created, but e-IDStack did not return a credentialDefinitionId. Do not rerun schema creation.`
    );
  }
  console.log(`Credential definition created with revocation disabled. Set IDS_CREDENTIAL_DEFINITION_ID=${credentialDefinitionId} in backend/.env.`);
}

setupCredentialProfile().catch((err) => {
  console.error('e-IDStack profile setup failed:', err.message);
  process.exitCode = 1;
});
