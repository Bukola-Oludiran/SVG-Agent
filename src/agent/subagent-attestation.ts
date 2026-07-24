import { createHash, createPrivateKey, createPublicKey, sign, verify } from 'node:crypto'
import { z } from 'zod'
import { canonicalJsonSha256, canonicalJsonStringify } from './canonical-json'

export const SUBAGENT_ATTESTATION_SCHEMA_VERSION = 1 as const
const sha256 = z.string().regex(/^[a-f0-9]{64}$/)
const id = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)

const SubagentAttestationBodySchema = z.object({
  schemaVersion: z.literal(SUBAGENT_ATTESTATION_SCHEMA_VERSION),
  role: z.enum(['author', 'blind-viewer', 'adjudicator', 'human-reviewer']),
  jobId: id,
  evidenceId: z.string().regex(/^blind-[a-f0-9]{16,32}$/).optional(),
  model: z.string().min(1).max(120),
  sessionId: z.string().min(1).max(240),
  promptSha256: sha256,
  inputBundleSha256: sha256,
  outputSha256: sha256,
  issuedAt: z.string().datetime({ offset: true }),
  nonce: z.string().regex(/^[a-f0-9]{32}$/),
  signerKeyId: id,
}).strict()

export const SubagentAttestationSchema = SubagentAttestationBodySchema.extend({
  bodySha256: sha256,
  signature: z.string().regex(/^[A-Za-z0-9+/]+={0,2}$/),
}).strict()

export type SubagentAttestationBody = z.infer<typeof SubagentAttestationBodySchema>
export type SubagentAttestation = z.infer<typeof SubagentAttestationSchema>

export function createSubagentAttestation(
  bodyInput: SubagentAttestationBody,
  privateKeyPem: string,
): SubagentAttestation {
  const body = SubagentAttestationBodySchema.parse(bodyInput)
  const encoded = canonicalJsonStringify(body)
  const privateKey = createPrivateKey(privateKeyPem)
  if (privateKey.asymmetricKeyType !== 'ed25519') throw new Error('Attestation signing key must be Ed25519.')
  return SubagentAttestationSchema.parse({
    ...body,
    bodySha256: createHash('sha256').update(encoded).digest('hex'),
    signature: sign(null, Buffer.from(encoded), privateKey).toString('base64'),
  })
}

export function verifySubagentAttestation(
  attestationInput: SubagentAttestation,
  publicKeyPem: string,
): boolean {
  const attestation = SubagentAttestationSchema.parse(attestationInput)
  const { bodySha256, signature, ...body } = attestation
  const encoded = canonicalJsonStringify(body)
  if (bodySha256 !== canonicalJsonSha256(body)) return false
  const publicKey = createPublicKey(publicKeyPem)
  if (publicKey.asymmetricKeyType !== 'ed25519') throw new Error('Attestation verification key must be Ed25519.')
  return verify(null, Buffer.from(encoded), publicKey, Buffer.from(signature, 'base64'))
}
