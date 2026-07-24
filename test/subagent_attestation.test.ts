import { createHash, generateKeyPairSync } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import {
  createSubagentAttestation,
  verifySubagentAttestation,
} from '../src/agent/subagent-attestation'

const digest = (value: string) => createHash('sha256').update(value).digest('hex')

describe('subagent provenance attestations', () => {
  it('signs canonical role/input/output linkage and verifies it with Ed25519', () => {
    const pair = generateKeyPairSync('ed25519')
    const privatePem = pair.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString()
    const publicPem = pair.publicKey.export({ type: 'spki', format: 'pem' }).toString()
    const attestation = createSubagentAttestation({
      schemaVersion: 1,
      role: 'blind-viewer',
      jobId: 'skillopt-live-job',
      evidenceId: 'blind-0123456789abcdef0123456789abcdef',
      model: 'gpt-5.6',
      sessionId: 'viewer-session-1',
      promptSha256: digest('prompt'),
      inputBundleSha256: digest('pixels and anonymous evidence'),
      outputSha256: digest('blind report'),
      issuedAt: '2026-07-23T19:00:00.000Z',
      nonce: '0123456789abcdef0123456789abcdef',
      signerKeyId: 'bench-orchestrator-v1',
    }, privatePem)
    expect(verifySubagentAttestation(attestation, publicPem)).toBe(true)
  })

  it('fails verification after role, evidence, output, or signature tampering', () => {
    const pair = generateKeyPairSync('ed25519')
    const privatePem = pair.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString()
    const publicPem = pair.publicKey.export({ type: 'spki', format: 'pem' }).toString()
    const attestation = createSubagentAttestation({
      schemaVersion: 1,
      role: 'author',
      jobId: 'skillopt-live-job',
      model: 'gpt-5.6',
      sessionId: 'author-session-1',
      promptSha256: digest('prompt'),
      inputBundleSha256: digest('packet'),
      outputSha256: digest('proposal'),
      issuedAt: '2026-07-23T19:00:00.000Z',
      nonce: 'abcdef0123456789abcdef0123456789',
      signerKeyId: 'bench-orchestrator-v1',
    }, privatePem)
    expect(verifySubagentAttestation({ ...attestation, outputSha256: digest('other') }, publicPem)).toBe(false)
    expect(verifySubagentAttestation({ ...attestation, role: 'adjudicator' }, publicPem)).toBe(false)
    expect(verifySubagentAttestation({ ...attestation, signature: `${attestation.signature.slice(0, -4)}AAAA` }, publicPem))
      .toBe(false)
  })
})
