import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface BillingRequest {
  payer_id: string;
  exam_type: string;
  procedures: string[];
  diagnosis: string;
}

export async function POST(req: NextRequest) {
  const body: BillingRequest = await req.json();
  const { payer_id, exam_type, procedures } = body;

  if (!payer_id || !exam_type) {
    return NextResponse.json({ error: 'payer_id and exam_type are required' }, { status: 400 });
  }

  // 1. Check hard exclusions for this payer + any selected procedures
  const { data: exclusions } = await supabase
    .from('bc_payer_exclusions')
    .select('cpt_code, reason, note')
    .eq('payer_id', payer_id)
    .in('cpt_code', procedures.length > 0 ? procedures : ['__none__']);

  // 2. Query all rules matching payer + exam_type
  const { data: rules, error } = await supabase
    .from('bc_billing_rules')
    .select('*')
    .eq('payer_id', payer_id)
    .eq('exam_type', exam_type);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!rules || rules.length === 0) {
    return NextResponse.json({ no_match: true });
  }

  // 3. Find the most specific match — rule whose procedures overlap most with input
  const inputSet = new Set(procedures);

  let bestRule = null;
  let bestScore = -1;

  for (const rule of rules) {
    const ruleProcedures: string[] = rule.procedures ?? [];

    // A rule with no procedures matches only when no procedures are selected
    if (ruleProcedures.length === 0) {
      if (inputSet.size === 0 && bestScore < 0) {
        bestRule = rule;
        bestScore = 0;
      }
      continue;
    }

    // Count how many of the rule's required procedures are in the input
    const matchCount = ruleProcedures.filter((p) => inputSet.has(p)).length;

    // Only consider it a match if ALL of the rule's procedures are present in input
    if (matchCount === ruleProcedures.length && matchCount > bestScore) {
      bestScore = matchCount;
      bestRule = rule;
    }
  }

  if (!bestRule) {
    return NextResponse.json({ no_match: true });
  }

  return NextResponse.json({
    recommended_cpt_codes: bestRule.recommended_cpt_codes,
    modifiers: bestRule.modifiers,
    primary_icd10: bestRule.primary_icd10,
    bundling_warnings: bestRule.bundling_warnings,
    payer_notes: bestRule.payer_notes,
    estimated_reimbursement: bestRule.estimated_reimbursement,
    exclusions: exclusions ?? [],
  });
}
