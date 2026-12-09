import test from 'node:test';
import assert from 'node:assert/strict';
import { previewSyntheticPatientImport } from './preview.mts';

const system = 'https://scansim.example/fhir/sid/synthetic-patient';

function patient(id: string, value: string, details: Record<string, unknown> = {}) {
  return {
    fullUrl: 'https://example.invalid/Patient/' + id,
    resource: { resourceType: 'Patient', id, identifier: [{ system, value }], ...details },
  };
}

function bundle(...entry: unknown[]) {
  return { resourceType: 'Bundle', type: 'collection', entry };
}

test('projects the minimum synthetic fields and omits names, dates and source URLs', () => {
  const result = previewSyntheticPatientImport(bundle(
    patient('dummy-1', 'SYN-0001', {
      active: true, name: [{ family: 'Example' }], birthDate: '2000-01-01',
      telecom: [{ system: 'email', value: 'fixture@example.invalid' }],
    }),
    patient('dummy-2', 'SYN-0002'),
  ));
  assert.deepEqual(result, {
    accepted: [
      { sourceRow: 0, syntheticId: 'SYN-0001', active: true },
      { sourceRow: 1, syntheticId: 'SYN-0002', active: null },
    ],
    issues: [],
  });
});

test('flags duplicate demo identifiers even when source resource IDs differ', () => {
  const result = previewSyntheticPatientImport(bundle(
    patient('first', 'SYN-0001'), patient('second', 'SYN-0001'),
  ));
  assert.equal(result.accepted.length, 1);
  assert.deepEqual(result.issues, [{ entry: 1, code: 'duplicate' }]);
});

test('does not accept external identifiers or multiple synthetic identifiers', () => {
  const result = previewSyntheticPatientImport(bundle(
    patient('external', 'SYN-0001', { identifier: [{ system: 'https://example.invalid', value: 'SYN-0001' }] }),
    patient('ambiguous', 'SYN-0001', { identifier: [{ system, value: 'SYN-0001' }, { system, value: 'SYN-0002' }] }),
  ));
  assert.deepEqual(result, {
    accepted: [], issues: [{ entry: 0, code: 'invalid-identifier' }, { entry: 1, code: 'invalid-identifier' }],
  });
});

test('reports unsupported or invalid entries by index without echoing source fields', () => {
  const result = previewSyntheticPatientImport(bundle(
    { fullUrl: 'https://example.invalid/Observation/1', resource: { resourceType: 'Observation' } },
    { resource: { resourceType: 'Patient', id: 'incomplete' } },
    patient('bad', 'SYN-missing'),
  ));
  assert.deepEqual(result.issues, [
    { entry: 0, code: 'unsupported-resource' },
    { entry: 1, code: 'invalid-entry' },
    { entry: 2, code: 'invalid-identifier' },
  ]);
});

test('rejects unsupported bundle types and overlong batches', () => {
  assert.throws(() => previewSyntheticPatientImport({ ...bundle(), type: 'transaction' }), /synthetic collection/);
  assert.throws(() => previewSyntheticPatientImport(bundle(...Array(101))), /up to 100/);
  assert.deepEqual(previewSyntheticPatientImport({ ...bundle(), type: 'searchset' }), { accepted: [], issues: [] });
});
