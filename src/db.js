import { supabase } from "./supabaseClient";

// ============================================================
//  프로필
// ============================================================
export async function getProfile(userId) {
  const { data } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
  return data;
}

export async function upsertProfile(userId, fields) {
  const { data, error } = await supabase
    .from("profiles")
    .upsert({ id: userId, ...fields, updated_at: new Date().toISOString() })
    .select()
    .maybeSingle();
  if (error) console.error("프로필 저장 오류:", error);
  return data;
}

// ============================================================
//  게시판
// ============================================================
export async function fetchPosts() {
  const { data } = await supabase
    .from("posts")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);
  return data || [];
}

export async function createPost(userId, authorName, content) {
  const { data, error } = await supabase
    .from("posts")
    .insert({ user_id: userId, author_name: authorName, content })
    .select()
    .maybeSingle();
  if (error) console.error("게시글 작성 오류:", error);
  return data;
}

export async function updatePost(id, content) {
  const { error } = await supabase.from("posts").update({ content }).eq("id", id);
  if (error) console.error("게시글 수정 오류:", error);
  return !error;
}

export async function deletePost(id) {
  const { error } = await supabase.from("posts").delete().eq("id", id);
  if (error) console.error("게시글 삭제 오류:", error);
  return !error;
}

// ============================================================
//  학습 세션 (실시간 랭킹)
// ============================================================
export async function upsertSession(userId, displayName, totalSeconds, isStudying) {
  const { error } = await supabase.from("study_sessions").upsert({
    user_id: userId,
    display_name: displayName,
    total_seconds: totalSeconds,
    is_studying: isStudying,
    study_date: new Date().toISOString().slice(0, 10),
    updated_at: new Date().toISOString(),
  });
  if (error) console.error("세션 저장 오류:", error);
}

export async function fetchRanking() {
  const today = new Date().toISOString().slice(0, 10);
  const { data } = await supabase
    .from("study_sessions")
    .select("*")
    .eq("study_date", today)
    .order("total_seconds", { ascending: false })
    .limit(100);
  return data || [];
}

// ============================================================
//  스터디 그룹
// ============================================================
// 6자리 랜덤 코드 생성
export function genGroupCode() {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let code = "";
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

export async function isCodeTaken(code) {
  const { data } = await supabase.from("groups").select("id").eq("code", code).maybeSingle();
  return !!data;
}

export async function createGroup(ownerId, fields) {
  // 코드 중복 방지: 지정 코드가 있으면 검사, 없으면 랜덤 생성
  let code = fields.code?.toUpperCase();
  if (code) {
    if (await isCodeTaken(code)) return { error: "codeExists" };
  } else {
    do { code = genGroupCode(); } while (await isCodeTaken(code));
  }

  const { data, error } = await supabase
    .from("groups")
    .insert({ ...fields, code, owner_id: ownerId })
    .select()
    .maybeSingle();
  if (error) return { error: error.message };

  // 만든 사람 자동 가입
  await supabase.from("group_members").insert({ group_id: data.id, user_id: ownerId });
  return { data };
}

export async function joinGroupByCode(userId, code) {
  const { data: group } = await supabase
    .from("groups").select("*").eq("code", code.toUpperCase()).maybeSingle();
  if (!group) return { error: "codeNotFound" };

  const { data: existing } = await supabase
    .from("group_members").select("id").eq("group_id", group.id).eq("user_id", userId).maybeSingle();
  if (existing) return { error: "alreadyJoined" };

  const { error } = await supabase.from("group_members").insert({ group_id: group.id, user_id: userId });
  if (error) return { error: error.message };
  return { data: group };
}

export async function fetchMyGroups(userId) {
  const { data: memberships } = await supabase
    .from("group_members").select("group_id").eq("user_id", userId);
  if (!memberships || memberships.length === 0) return [];

  const ids = memberships.map((m) => m.group_id);
  const { data: groups } = await supabase.from("groups").select("*").in("id", ids);

  // 각 그룹 멤버 수 세기
  const result = [];
  for (const g of groups || []) {
    const { count } = await supabase
      .from("group_members").select("*", { count: "exact", head: true }).eq("group_id", g.id);
    result.push({ ...g, memberCount: count || 0 });
  }
  return result;
}

export async function updateGroup(id, fields) {
  const { error } = await supabase.from("groups").update(fields).eq("id", id);
  return !error;
}

export async function deleteGroup(id) {
  const { error } = await supabase.from("groups").delete().eq("id", id);
  return !error;
}

export async function leaveGroup(userId, groupId) {
  const { error } = await supabase
    .from("group_members").delete().eq("user_id", userId).eq("group_id", groupId);
  return !error;
}
