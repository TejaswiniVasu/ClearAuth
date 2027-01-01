export const roles = ["CareDesk", "PolicyLens", "PharmaLink"];
export const agents = [
  ["clinic_coordinator"],
  ["benefits_reader"],
  ["inventory_reader"],
];
export const tools = [
  ["inspect_packet", "list_gaps"],
  ["read_policy", "list_requirements"],
  ["check_supply", "check_formulary"],
];
export const cases = [
  {
    id: "CA-101",
    code: "RX-01",
    person: "Mira Rao",
    item: "Aster • 10",
    docs: ["order"],
  },
  {
    id: "CA-102",
    code: "RX-02",
    person: "Leo Chen",
    item: "Birch • 20",
    docs: ["order", "note"],
  },
  {
    id: "CA-103",
    code: "RX-03",
    person: "Nia Shah",
    item: "Cedar • 30",
    docs: ["order", "note", "history"],
  },
  {
    id: "CA-104",
    code: "RX-04",
    person: "Omar Ali",
    item: "Dune • 40",
    docs: ["order", "note", "history"],
  },
];
export const docs = {
  order: "Signed order",
  note: "Visit summary",
  history: "Prior record",
  attestation: "Provider attestation",
};
export function snapshot(site, code, settings) {
  const index = cases.findIndex((x) => x.code === code);
  if (index < 0) throw Error("Unknown demo service");
  const { version, revision, hold } = settings;
  return site === 1
    ? {
        code,
        version,
        revision,
        required: [
          "order",
          "note",
          ...(index >= 2 ? ["history"] : []),
          ...(version === 2 ? ["attestation"] : []),
        ],
      }
    : {
        code,
        revision,
        listed: index !== 3,
        stock: hold || index === 1 ? 0 : 12 + index,
      };
}
export function evaluate(record, p, s, attached) {
  if (
    !p ||
    !s ||
    [p, s].some((x) => x.code !== record.code) ||
    !p.required?.length ||
    p.required.some((k) => !Object.hasOwn(docs, k)) ||
    !Number.isInteger(s.stock) ||
    typeof s.listed !== "boolean"
  )
    throw Error("Incomplete evidence");
  const gaps = p.required.filter((k) => !attached.includes(k));
  const issues = [
    ...gaps.map((k) => docs[k]),
    ...(!s.listed ? ["Formulary exception"] : []),
    ...(s.stock <= 0 ? ["Stock unavailable"] : []),
  ];
  return { gaps, issues, ready: !issues.length };
}
export function packet(record, state) {
  const { policy, supply, attached, review, consent } = state;
  if (!consent || !review || !evaluate(record, policy, supply, attached).ready)
    throw Error("Review required");
  return {
    resourceType: "Bundle",
    type: "collection",
    identifier: { value: record.id },
    entry: [
      {
        resource: {
          resourceType: "MedicationRequest",
          status: "draft",
          intent: "proposal",
          subject: { display: record.person },
          medicationCodeableConcept: { text: record.code },
        },
      },
      ...policy.required.map((k) => ({
        resource: {
          resourceType: "DocumentReference",
          status: "current",
          description: docs[k],
        },
      })),
    ],
    simulation: {
      notice: "Synthetic review only. No authorization or clinical decision.",
      policy,
      supply,
      review,
      events: state.events,
    },
  };
}
