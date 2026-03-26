import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

async function seed() {
  // Fetch payer UUIDs dynamically
  const { data: payers, error: payersError } = await supabase
    .from('dm_payers')
    .select('id, name');

  if (payersError || !payers) {
    console.error('Failed to fetch payers:', payersError);
    process.exit(1);
  }

  console.log('Found payers:', payers.map((p) => p.name));

  const medicare = payers.find((p) => p.name.toLowerCase().includes('medicare'));
  const vsp = payers.find((p) => p.name.toLowerCase().includes('vsp'));

  if (!medicare) {
    console.error('Medicare payer not found. Available:', payers.map((p) => p.name));
    process.exit(1);
  }
  if (!vsp) {
    console.error('VSP payer not found. Available:', payers.map((p) => p.name));
    process.exit(1);
  }

  console.log(`Medicare ID: ${medicare.id}`);
  console.log(`VSP ID: ${vsp.id}`);

  // ── bc_payer_exclusions ──────────────────────────────────────────────────────
  const exclusions = [
    {
      payer_id: medicare.id,
      cpt_code: '92015',
      reason: 'Refraction is a statutory exclusion under Medicare',
      note: 'Bill patient directly or to vision plan',
    },
  ];

  const { error: exclError } = await supabase
    .from('bc_payer_exclusions')
    .insert(exclusions);

  if (exclError) {
    console.error('Failed to insert exclusions:', exclError);
    process.exit(1);
  }
  console.log(`Inserted ${exclusions.length} payer exclusion(s).`);

  // ── bc_billing_rules ─────────────────────────────────────────────────────────
  const rules = [
    // Medicare — comprehensive_established — no extras
    {
      payer_id: medicare.id,
      exam_type: 'comprehensive_established',
      procedures: [],
      recommended_cpt_codes: ['92014'],
      modifiers: null,
      primary_icd10: 'E11.39',
      bundling_warnings: ['Do not use Z01.00 — will deny CO-50'],
      payer_notes: null,
      estimated_reimbursement: 75,
    },
    // Medicare — comprehensive_established — OCT retina (92134)
    {
      payer_id: medicare.id,
      exam_type: 'comprehensive_established',
      procedures: ['92134'],
      recommended_cpt_codes: ['92014', '92134'],
      modifiers: { '92134': '-59' },
      primary_icd10: 'E11.39',
      bundling_warnings: [
        'Requires retinal diagnosis (E11.39 or H35.30)',
        'Ensure OCT retina documented in chart notes',
      ],
      payer_notes: null,
      estimated_reimbursement: 160,
    },
    // Medicare — comprehensive_established — OCT optic nerve (92133)
    {
      payer_id: medicare.id,
      exam_type: 'comprehensive_established',
      procedures: ['92133'],
      recommended_cpt_codes: ['92014', '92133'],
      modifiers: { '92133': '-59' },
      primary_icd10: 'H40.11',
      bundling_warnings: ['Requires glaucoma diagnosis (H40.xx)'],
      payer_notes: null,
      estimated_reimbursement: 140,
    },
    // Medicare — comprehensive_established — OCT optic nerve + OCT retina (92133 + 92134)
    {
      payer_id: medicare.id,
      exam_type: 'comprehensive_established',
      procedures: ['92133', '92134'],
      recommended_cpt_codes: ['92014', '92133', '92134'],
      modifiers: { '92133': '-59', '92134': '-59' },
      primary_icd10: 'E11.39',
      bundling_warnings: [
        'Each OCT requires separate supporting diagnosis',
        '92133 needs H40.xx, 92134 needs E11.39 or H35.30',
      ],
      payer_notes: null,
      estimated_reimbursement: 205,
    },
    // Medicare — comprehensive_established — Visual field (92083)
    {
      payer_id: medicare.id,
      exam_type: 'comprehensive_established',
      procedures: ['92083'],
      recommended_cpt_codes: ['92014', '92083'],
      modifiers: null,
      primary_icd10: 'H40.11',
      bundling_warnings: [
        'Must document glaucoma or visual field defect in chart notes',
      ],
      payer_notes: null,
      estimated_reimbursement: 130,
    },
    // Medicare — comprehensive_new — no extras
    {
      payer_id: medicare.id,
      exam_type: 'comprehensive_new',
      procedures: [],
      recommended_cpt_codes: ['92004'],
      modifiers: null,
      primary_icd10: 'E11.39',
      bundling_warnings: ['Do not bill 92015 — Medicare exclusion'],
      payer_notes: null,
      estimated_reimbursement: 110,
    },
    // VSP — comprehensive_established — no extras
    {
      payer_id: vsp.id,
      exam_type: 'comprehensive_established',
      procedures: [],
      recommended_cpt_codes: ['92014'],
      modifiers: null,
      primary_icd10: 'Z01.00',
      bundling_warnings: null,
      payer_notes:
        'Use VSP authorization number. Refraction billable to VSP unlike Medicare.',
      estimated_reimbursement: null,
    },
    // VSP — comprehensive_established — Refraction (92015)
    {
      payer_id: vsp.id,
      exam_type: 'comprehensive_established',
      procedures: ['92015'],
      recommended_cpt_codes: ['92014', '92015'],
      modifiers: null,
      primary_icd10: 'Z01.00',
      bundling_warnings: null,
      payer_notes:
        'Verify frame/lens allowance in Eyefinity before submitting.',
      estimated_reimbursement: null,
    },
  ];

  const { error: rulesError } = await supabase
    .from('bc_billing_rules')
    .insert(rules);

  if (rulesError) {
    console.error('Failed to insert billing rules:', rulesError);
    process.exit(1);
  }
  console.log(`Inserted ${rules.length} billing rule(s).`);
  console.log('Seed complete.');
}

seed();
