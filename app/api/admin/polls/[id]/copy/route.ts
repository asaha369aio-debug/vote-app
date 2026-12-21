import { NextRequest, NextResponse } from 'next/server'
import { isAdminRequest } from '@/lib/adminSession'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { deletePolls } from '@/lib/pollUpdate'
import { deletePointsSnapshot } from '@/lib/pointsSnapshot'
import { itemPointsCategory, parsePoints } from '@/lib/pointsSettings'

// 最終投票の項目を複製する。質問文・選択肢・持ち票はそのまま、票は引き継がない
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isAdminRequest(req)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const { id } = await params

  const { data: source } = await supabaseAdmin.from('polls').select('question').eq('id', id).eq('category', 'vote').maybeSingle()
  if (!source) return NextResponse.json({ error: 'not found' }, { status: 404 })

  const [{ data: options, error: optReadError }, { data: points }] = await Promise.all([
    supabaseAdmin.from('poll_options').select('text').eq('poll_id', id),
    supabaseAdmin.from('polls').select('question').eq('category', itemPointsCategory(id)).limit(1),
  ])
  if (optReadError || !options) return NextResponse.json({ error: optReadError?.message ?? 'failed to read options' }, { status: 500 })

  const { data: poll, error } = await supabaseAdmin.from('polls').insert({ question: source.question, category: 'vote' }).select().single()
  if (error || !poll) return NextResponse.json({ error: error?.message ?? 'failed to copy poll' }, { status: 500 })

  // 選択肢は元の項目と同じ順番で作る。持ち票は全体設定ではなく元の項目の値を引き継ぐ
  const [{ error: optError }, { error: pointsError }] = await Promise.all([
    supabaseAdmin.from('poll_options').insert(options.map((o) => ({ poll_id: poll.id, text: o.text }))),
    supabaseAdmin.from('polls').insert({ question: String(parsePoints('vote', points?.[0]?.question)), category: itemPointsCategory(poll.id) }),
  ])
  if (optError || pointsError) {
    // 途中で失敗したら、中途半端な複製を残さない
    await deletePolls([poll.id])
    await deletePointsSnapshot(poll.id)
    return NextResponse.json({ error: (optError ?? pointsError)!.message }, { status: 500 })
  }

  return NextResponse.json({ poll })
}
