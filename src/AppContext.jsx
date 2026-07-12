import { createContext, useContext, useState, useEffect } from "react";

const AppContext = createContext(null);

const translations = {
  ko: {
    appName: "Sangam Motion Tutor",
    tagline: "상암고 AI 학습 코치",
    login: "GitHub 계정으로 시작하기",
    logout: "로그아웃",
    loginDesc: "AI 자세 감지와 실시간 랭킹으로 함께 공부하는 상암고 스마트 독서실",
    tabTimer: "타이머", tabPlanner: "플래너", tabStats: "통계",
    tabRanking: "랭킹", tabBoard: "게시판", tabMeal: "급식",
    today: "오늘", focusing: "현재 집중",
    start: "시작", pause: "일시정지", stop: "종료",
    selectSubject: "과목을 선택하세요", studying: "공부 중", myStatus: "내 학습 상태",
    normal: "집중 중이에요! 👏",
    drowsy: "졸음 감지! 스트레칭 한 번? 😴",
    usingPhone: "폰 내려놓고 다시 집중! 🚨",
    camLoading: "AI 모델 불러오는 중...",
    camError: "카메라 권한을 확인해주세요",
    camWaiting: "감지 대기 중",
    liveRanking: "실시간 랭킹", studyingNow: "명 공부 중", myRank: "내 순위", rank: "등",
    korean: "국어", math: "수학", english: "영어", science: "과학/사회", etc: "기타",
    todoTitle: "오늘의 할 일", addTodo: "할 일 추가...", planner10: "10분 플래너",
    totalTime: "총 공부시간", maxFocus: "최대 집중시간", subjectRatio: "과목별 비율",
    boardTitle: "상암고 게시판", postPlaceholder: "친구들과 나눌 이야기를 적어보세요...", send: "등록",
    mealTitle: "오늘의 급식", noMeal: "오늘은 급식 정보가 없어요", mealLoading: "급식 불러오는 중...",
    aiCoach: "AI 튜터", aiPlaceholder: "막히는 문제나 개념을 물어보세요!",
    aiAsk: "질문하기", aiThinking: "생각 중...", aiClose: "닫기",
    profile: "프로필", editProfile: "프로필 수정", displayName: "이름", grade: "학년",
    grade1: "1학년", grade2: "2학년", grade3: "3학년",
    save: "저장", cancel: "취소", namePlaceholder: "표시할 이름을 입력하세요",
    edit: "수정", delete: "삭제", editTodo: "할 일 수정", admin: "관리자",
    noPost: "아직 글이 없어요. 첫 글을 남겨보세요!", loading: "불러오는 중...",
    noOneStudying: "아직 아무도 공부 안 해요. 첫 주자가 되어보세요!",
    setupProfile: "프로필을 설정해주세요", startNow: "시작하기",
    age: "나이", studentNo: "학번", gender: "성별",
    genderM: "남", genderF: "여", genderN: "선택 안 함",
    optional: "(선택)",
    tabGroup: "그룹",
    myGroups: "내가 가입한 그룹", noGroup: "속한 그룹이 없습니다",
    joinGroup: "그룹 참가하기", createGroup: "그룹 만들기",
    groupName: "그룹 이름", groupNamePh: "그룹명을 적어주세요",
    category: "카테고리", categoryPh: "카테고리를 선택해주세요",
    dailyGoal: "일일 목표 시간", maxMembers: "모집 인원",
    groupPw: "비밀번호", groupPwPh: "비밀번호는 선택사항입니다",
    groupDesc: "그룹 소개/공지", groupDescPh: "규칙 / 화이팅 등 어떤 그룹인지 설명해주세요!",
    groupCode: "그룹 코드", groupCodePh: "참가할 그룹 코드 6자리",
    enterCode: "코드로 참가", create: "만들기", join: "참가",
    codeExists: "이미 사용 중인 코드입니다", codeNotFound: "해당 코드의 그룹이 없습니다",
    alreadyJoined: "이미 가입한 그룹입니다", leaveGroup: "탈퇴",
    members: "명", goalHours: "목표", owner: "그룹장",
    editGroup: "그룹 수정", deleteGroup: "그룹 삭제", startDate: "시작일",
    catLang: "어학", catMath: "수학", catScience: "과학", catCommon: "공통", catEtc: "기타",
  },
  en: {
    appName: "Sangam Motion Tutor",
    tagline: "Sangam AI Study Coach",
    login: "Sign in with GitHub",
    logout: "Log out",
    loginDesc: "Smart study room with AI posture detection and live ranking",
    tabTimer: "Timer", tabPlanner: "Planner", tabStats: "Stats",
    tabRanking: "Ranking", tabBoard: "Board", tabMeal: "Meal",
    today: "Today", focusing: "Focus now",
    start: "Start", pause: "Pause", stop: "Stop",
    selectSubject: "Select a subject", studying: "studying", myStatus: "My status",
    normal: "Great focus! 👏",
    drowsy: "Drowsy detected! Stretch? 😴",
    usingPhone: "Put the phone down! 🚨",
    camLoading: "Loading AI model...",
    camError: "Check camera permission",
    camWaiting: "Standby",
    liveRanking: "Live Ranking", studyingNow: "studying now", myRank: "My rank", rank: "",
    korean: "Korean", math: "Math", english: "English", science: "Science/Social", etc: "Etc",
    todoTitle: "To-do", addTodo: "Add a task...", planner10: "10-min Planner",
    totalTime: "Total time", maxFocus: "Max focus", subjectRatio: "By subject",
    boardTitle: "Board", postPlaceholder: "Share something with friends...", send: "Post",
    mealTitle: "Today's meal", noMeal: "No meal info today", mealLoading: "Loading meal...",
    aiCoach: "AI Tutor", aiPlaceholder: "Ask about any concept or problem!",
    aiAsk: "Ask", aiThinking: "Thinking...", aiClose: "Close",
    profile: "Profile", editProfile: "Edit profile", displayName: "Name", grade: "Grade",
    grade1: "Grade 1", grade2: "Grade 2", grade3: "Grade 3",
    save: "Save", cancel: "Cancel", namePlaceholder: "Enter your display name",
    edit: "Edit", delete: "Delete", editTodo: "Edit task", admin: "Admin",
    noPost: "No posts yet. Be the first!", loading: "Loading...",
    noOneStudying: "No one studying yet. Be the first!",
    setupProfile: "Set up your profile", startNow: "Get started",
    age: "Age", studentNo: "Student ID", gender: "Gender",
    genderM: "Male", genderF: "Female", genderN: "Prefer not to say",
    optional: "(optional)",
    tabGroup: "Group",
    myGroups: "My Groups", noGroup: "You haven't joined any group",
    joinGroup: "Join a group", createGroup: "Create a group",
    groupName: "Group name", groupNamePh: "Enter group name",
    category: "Category", categoryPh: "Select a category",
    dailyGoal: "Daily goal (hrs)", maxMembers: "Max members",
    groupPw: "Password", groupPwPh: "Password is optional",
    groupDesc: "Description / Notice", groupDescPh: "Rules, cheers, what's this group about!",
    groupCode: "Group code", groupCodePh: "6-digit group code to join",
    enterCode: "Join by code", create: "Create", join: "Join",
    codeExists: "This code is already in use", codeNotFound: "No group with that code",
    alreadyJoined: "Already joined this group", leaveGroup: "Leave",
    members: "members", goalHours: "Goal", owner: "Owner",
    editGroup: "Edit group", deleteGroup: "Delete group", startDate: "Start date",
    catLang: "Language", catMath: "Math", catScience: "Science", catCommon: "Common", catEtc: "Etc",
  },
};

export function AppProvider({ children }) {
  const [theme, setTheme] = useState(() => localStorage.getItem("theme") || "dark");
  const [lang, setLang] = useState(() => localStorage.getItem("lang") || "ko");

  useEffect(() => {
    localStorage.setItem("theme", theme);
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  useEffect(() => { localStorage.setItem("lang", lang); }, [lang]);

  const toggleTheme = () => setTheme((t) => (t === "dark" ? "light" : "dark"));
  const toggleLang = () => setLang((l) => (l === "ko" ? "en" : "ko"));
  const t = (key) => translations[lang][key] || key;

  return (
    <AppContext.Provider value={{ theme, lang, toggleTheme, toggleLang, t }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
