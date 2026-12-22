import { NextRequest, NextResponse } from 'next/server'
import { isAdminRequest } from '@/lib/adminSession'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { INSHO_CATEGORY, inshoQuestionCategory } from '@/lib/insho'
import { deletePolls } from '@/lib/pollUpdate'
import { deletePointsSnapshot } from '@/lib/pointsSnapshot'
import { itemPointsCategory, parsePoints } from '@/lib/pointsSettings'

// 分割印象投票の項目を複製する。タイトル・全質問・選択肢・持ち票はそのまま、票は引き継がない
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isAdminRequest(req)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const { id } = await params

  const { data: source } = await supabaseAdmin.from('polls').select('question').eq('id', id).eq('category', INSHO_CATEGORY).maybeSingle()
  if (!source) return NextResponse.json({ error: 'not found' }, { status: 404 })

  const [{ data: questions, error: questionsError }, { data: points, error: pointsReadError }] = await Promise.all([
    supabaseAdmin.from('polls').select('id, question').eq('category', inshoQuestionCategory(id)).order('created_at'),
    supabaseAdmin.from('polls').select('question').eq('category', itemPointsCategory(id)).limit(1),
  ])
  if (questionsError || pointsReadError) return NextResponse.json({ error: (questionsError ?? pointsReadError)!.message }, { status: 500 })

  // 質問を持たない古い項目は、項目自身に選択肢が付いている
  const { data: options, error: optReadError } = await supabaseAdmin.from('poll_options').select('poll_id, text').in('poll_id', [id, ...questions.map((q) => q.id)])
  if (optReadError) return NextResponse.json({ error: optReadError.message }, { status: 500 })

  const { data: item, error } = await supabaseAdmin.from('polls').insert({ question: source.question, category: INSHO_CATEGORY }).select().single()
  if (error || !item) return NextResponse.json({ error: error?.message ?? 'failed to copy item' }, { status: 500 })

  const createdIds: string[] = [item.id]
  const copyOptions = async (fromId: string, toId: string) => {
    const rows = options.filter((o) => o.poll_id === fromId).map((o) => ({ poll_id: toId, text: o.text }))
    if (rows.length === 0) return
    const { error: optError } = await supabaseAdmin.from('poll_options').insert(rows)
    if (optError) throw new Error(optError.message)
  }

  try {
    await copyOptions(id, item.id)
    // 質問は作成順（created_at 昇順）で並べるため、1つずつ順番に作成する
    for (const q of questions) {
      const { data: poll, error: pollError } = await supabaseAdmin.from('polls').insert({ question: q.question, category: inshoQuestionCategory(item.id) }).select().single()
      if (pollError || !poll) throw new Error(pollError?.message ?? 'failed to copy question')
      createdIds.push(poll.id)
      await copyOptions(q.id, poll.id)
    }
    // 持ち票は全体設定ではなく元の項目の値を引き継ぐ
    const { error: pointsError } = await supabaseAdmin.from('polls').insert({ question: String(parsePoints('insho', points?.[0]?.question)), category: itemPointsCategory(item.id) })
    if (pointsError) throw new Error(pointsError.message)
  } catch (e) {
    // 途中で失敗したら、中途半端な複製を残さない
    await deletePolls(createdIds)
    await deletePointsSnapshot(item.id)
    return NextResponse.json({ error: e instanceof Error ? e.message : 'failed to copy item' }, { status: 500 })
  }

  return NextResponse.json({ poll: item })
}
