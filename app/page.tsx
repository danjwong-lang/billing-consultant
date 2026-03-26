'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const EXAM_TYPES = [
  { value: 'comprehensive_new', label: 'Comprehensive (new patient)' },
  { value: 'comprehensive_established', label: 'Comprehensive (established)' },
  { value: 'intermediate_new', label: 'Intermediate (new patient)' },
  { value: 'intermediate_established', label: 'Intermediate (established)' },
];

const PROCEDURES = [
  { code: '92015', label: 'Refraction' },
  { code: '92134', label: 'OCT retina' },
  { code: '92133', label: 'OCT optic nerve' },
  { code: '92083', label: 'Visual field' },
  { code: '92250', label: 'Fundus photography' },
  { code: '92310', label: 'Contact lens fitting' },
];

const DIAGNOSES = [
  { code: 'E11.39', label: 'E11.39 — Diabetic retinopathy' },
  { code: 'H40.11', label: 'H40.11 — Open-angle glaucoma' },
  { code: 'H40.10', label: 'H40.10 — Glaucoma suspect' },
  { code: 'H35.30', label: 'H35.30 — Macular degeneration' },
  { code: 'Z01.00', label: 'Z01.00 — Routine eye exam' },
  { code: 'H52.13', label: 'H52.13 — Astigmatism' },
];

interface Payer {
  id: string;
  name: string;
}

interface BillingResult {
  no_match?: boolean;
  recommended_cpt_codes?: string[];
  modifiers?: Record<string, string> | null;
  primary_icd10?: string;
  bundling_warnings?: string[] | null;
  payer_notes?: string | null;
  estimated_reimbursement?: number | null;
  exclusions?: { cpt_code: string; reason: string; note: string }[];
}

function CopyIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

export default function Home() {
  const [payers, setPayers] = useState<Payer[]>([]);
  const [payerId, setPayerId] = useState('');
  const [examType, setExamType] = useState('comprehensive_established');
  const [selectedProcedures, setSelectedProcedures] = useState<string[]>([]);
  const [diagnosis, setDiagnosis] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<BillingResult | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  useEffect(() => {
    supabase
      .from('dm_payers')
      .select('id, name')
      .order('name')
      .then(({ data }) => {
        if (data) setPayers(data);
      });
  }, []);

  function toggleProcedure(code: string) {
    setSelectedProcedures((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setResult(null);

    const res = await fetch('/api/billing-lookup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        payer_id: payerId,
        exam_type: examType,
        procedures: selectedProcedures,
        diagnosis,
      }),
    });

    const data = await res.json();
    setResult(data);
    setLoading(false);
  }

  function copyCode(code: string) {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1500);
  }

  function copyAll() {
    if (!result?.recommended_cpt_codes) return;
    const lines = result.recommended_cpt_codes.map((code) => {
      const mod = result.modifiers?.[code];
      return mod ? `${code} ${mod}` : code;
    });
    if (result.primary_icd10) lines.push(result.primary_icd10);
    navigator.clipboard.writeText(lines.join('\n'));
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 1500);
  }

  const hasResult = result && !result.no_match;

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-6xl mx-auto">
          <h1 className="text-lg font-semibold text-slate-900 tracking-tight">
            Billing Consultant
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">Optometry billing code lookup</p>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">

          {/* ── Left column: Input form ── */}
          <form onSubmit={handleSubmit} className="space-y-6">

            {/* Insurance */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Insurance
              </label>
              <select
                value={payerId}
                onChange={(e) => setPayerId(e.target.value)}
                required
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="">Select payer…</option>
                {payers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Exam type */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Exam Type
              </label>
              <div className="space-y-2">
                {EXAM_TYPES.map((et) => (
                  <label key={et.value} className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="radio"
                      name="examType"
                      value={et.value}
                      checked={examType === et.value}
                      onChange={() => setExamType(et.value)}
                      className="accent-blue-600"
                    />
                    <span className="text-sm text-slate-700">{et.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Procedures */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Additional Procedures
              </label>
              <div className="space-y-2">
                {PROCEDURES.map((proc) => (
                  <label key={proc.code} className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedProcedures.includes(proc.code)}
                      onChange={() => toggleProcedure(proc.code)}
                      className="accent-blue-600 h-4 w-4 rounded"
                    />
                    <span className="text-sm text-slate-700">
                      <span className="font-mono text-slate-500 text-xs mr-1">{proc.code}</span>
                      {proc.label}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Primary diagnosis */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Primary Diagnosis
              </label>
              <select
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                required
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="">Select diagnosis…</option>
                {DIAGNOSES.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={loading || !payerId || !diagnosis}
              className="w-full rounded-md bg-blue-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? 'Looking up…' : 'Get Billing Recommendation'}
            </button>
          </form>

          {/* ── Right column: Output card ── */}
          <div>
            {!result && !loading && (
              <div className="flex h-full min-h-48 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white px-8 text-center">
                <p className="text-sm text-slate-400">
                  Enter visit details to get billing codes
                </p>
              </div>
            )}

            {loading && (
              <div className="flex h-full min-h-48 items-center justify-center rounded-lg border border-slate-200 bg-white px-8 text-center">
                <p className="text-sm text-slate-400">Looking up rules…</p>
              </div>
            )}

            {result?.no_match && (
              <div className="flex h-full min-h-48 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 px-8 text-center">
                <p className="text-sm text-amber-700">
                  No exact rule found for this combination — review manually
                </p>
              </div>
            )}

            {hasResult && (
              <div className="rounded-lg border border-slate-200 bg-white shadow-sm divide-y divide-slate-100">

                {/* CPT codes */}
                <div className="px-5 py-4">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-500">
                      CPT Codes
                    </h2>
                    <button
                      onClick={copyAll}
                      className="flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 transition-colors"
                    >
                      {copiedAll ? <CheckIcon /> : <CopyIcon />}
                      {copiedAll ? 'Copied!' : 'Copy All'}
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {result.recommended_cpt_codes?.map((code) => {
                      const mod = result.modifiers?.[code];
                      const displayStr = mod ? `${code} — modifier: ${mod}` : code;
                      return (
                        <div
                          key={code}
                          className="flex items-center justify-between rounded bg-slate-50 px-3 py-2"
                        >
                          <span className="font-mono text-sm text-slate-900">
                            {displayStr}
                          </span>
                          <button
                            onClick={() => copyCode(displayStr)}
                            className="ml-3 text-slate-400 hover:text-slate-700 transition-colors"
                            title="Copy code"
                          >
                            {copiedCode === displayStr ? <CheckIcon /> : <CopyIcon />}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* ICD-10 */}
                {result.primary_icd10 && (
                  <div className="px-5 py-4">
                    <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-500 mb-2">
                      Primary ICD-10
                    </h2>
                    <span className="font-mono text-sm text-slate-900">
                      {result.primary_icd10}
                    </span>
                  </div>
                )}

                {/* Estimated reimbursement */}
                {result.estimated_reimbursement != null && (
                  <div className="px-5 py-4">
                    <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-500 mb-1">
                      Est. Reimbursement
                    </h2>
                    <span className="text-xl font-semibold text-slate-900">
                      ${result.estimated_reimbursement}
                    </span>
                  </div>
                )}

                {/* Payer exclusions */}
                {result.exclusions && result.exclusions.length > 0 && (
                  <div className="px-5 py-4 space-y-2">
                    <h2 className="text-xs font-semibold uppercase tracking-widest text-red-600 mb-2">
                      Payer Exclusions
                    </h2>
                    {result.exclusions.map((ex) => (
                      <div
                        key={ex.cpt_code}
                        className="rounded-md bg-red-50 border border-red-200 px-3 py-2.5"
                      >
                        <p className="text-xs font-mono font-semibold text-red-700 mb-0.5">
                          {ex.cpt_code}
                        </p>
                        <p className="text-xs text-red-800">{ex.reason}</p>
                        {ex.note && (
                          <p className="text-xs text-red-600 mt-0.5">{ex.note}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Bundling warnings */}
                {result.bundling_warnings && result.bundling_warnings.length > 0 && (
                  <div className="px-5 py-4 space-y-2">
                    <h2 className="text-xs font-semibold uppercase tracking-widest text-amber-600 mb-2">
                      Bundling Warnings
                    </h2>
                    {result.bundling_warnings.map((w, i) => (
                      <div
                        key={i}
                        className="rounded-md bg-amber-50 border border-amber-200 px-3 py-2.5"
                      >
                        <p className="text-xs text-amber-800">{w}</p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Payer notes */}
                {result.payer_notes && (
                  <div className="px-5 py-4">
                    <h2 className="text-xs font-semibold uppercase tracking-widest text-blue-600 mb-2">
                      Payer Notes
                    </h2>
                    <div className="rounded-md bg-blue-50 border border-blue-200 px-3 py-2.5">
                      <p className="text-xs text-blue-800">{result.payer_notes}</p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

        </div>
      </main>
    </div>
  );
}
