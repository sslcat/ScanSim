# Synthetic FHIR R4 import preview

This independent example previews synthetic Patient records in a FHIR R4 collection or searchset Bundle. It accepts one explicitly namespaced demonstration identifier per entry, flags duplicate or malformed entries, and returns only the fixture identifier and active status. Rejection results identify row indexes and reasons. The preview does not persist source data, follow source URLs, claim full FHIR validation or prove healthcare compliance. Use only fictional fixtures.

Run `node --test examples/fhir-import/preview.test.mts` from the repository root on Node.js 24. The tests show valid imported fields, duplicate handling, invalid and unsupported entries and the batch limit. The isolated example does not change the imaging application.

FHIR structure reference [HL7 FHIR R4 Bundle](https://www.hl7.org/fhir/R4/bundle.html).
