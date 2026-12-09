type JsonObject = Record<string, unknown>;

const syntheticSystem = 'https://scansim.example/fhir/sid/synthetic-patient';
const resourceIdPattern = /^[A-Za-z0-9.-]{1,64}$/;
const syntheticIdPattern = /^SYN-[0-9]{4}$/;
const batchLimit = 100;

function isObject(value: unknown): value is JsonObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

type Issue = {
  entry: number;
  code: 'invalid-entry' | 'unsupported-resource' | 'invalid-identifier' | 'duplicate';
};

type ImportPreview = {
  accepted: { sourceRow: number; syntheticId: string; active: boolean | null }[];
  issues: Issue[];
};

export function previewSyntheticPatientImport(bundle: unknown): ImportPreview {
  if (!isObject(bundle) || bundle.resourceType !== 'Bundle' ||
      (bundle.type !== 'collection' && bundle.type !== 'searchset') ||
      !Array.isArray(bundle.entry) || bundle.entry.length > batchLimit) {
    throw new Error('Expected a synthetic collection or searchset Bundle with up to 100 entries.');
  }

  const accepted: ImportPreview['accepted'] = [];
  const issues: Issue[] = [];
  const seen = new Set<string>();

  for (const [entry, item] of bundle.entry.entries()) {
    if (!isObject(item) || typeof item.fullUrl !== 'string' || !item.fullUrl.trim() || !isObject(item.resource)) {
      issues.push({ entry, code: 'invalid-entry' });
      continue;
    }

    const patient = item.resource;
    if (patient.resourceType !== 'Patient') {
      issues.push({ entry, code: 'unsupported-resource' });
      continue;
    }

    const identifiers = Array.isArray(patient.identifier) ? patient.identifier : [];
    const matches = identifiers.filter(isObject).filter(({ system }) => system === syntheticSystem);
    const syntheticId = matches[0]?.value;
    if (typeof patient.id !== 'string' || !resourceIdPattern.test(patient.id) ||
        matches.length !== 1 || typeof syntheticId !== 'string' || !syntheticIdPattern.test(syntheticId) ||
        (patient.active !== undefined && typeof patient.active !== 'boolean')) {
      issues.push({ entry, code: 'invalid-identifier' });
      continue;
    }

    if (seen.has(syntheticId)) {
      issues.push({ entry, code: 'duplicate' });
      continue;
    }
    seen.add(syntheticId);
    accepted.push({ sourceRow: entry, syntheticId, active: patient.active ?? null });
  }

  return { accepted, issues };
}
