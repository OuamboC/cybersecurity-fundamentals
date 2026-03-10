// Supabase Configuration
// Copy this file to supabase-config.js and replace with your actual credentials
const SUPABASE_URL = "YOUR_SUPABASE_PROJECT_URL";
const SUPABASE_ANON_KEY = "YOUR_SUPABASE_ANON_KEY";

// Initialize Supabase client
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ============================================
// AUTHENTICATION FUNCTIONS
// ============================================

async function signInWithGitHub() {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "github",
    options: {
      redirectTo: window.location.origin + "/index.html",
    },
  });
  if (error) {
    console.error("GitHub sign-in error:", error.message);
    showNotification("Sign-in failed: " + error.message, "error");
  }
  return { data, error };
}

async function signInWithGoogle() {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: window.location.origin + "/index.html",
    },
  });
  if (error) {
    console.error("Google sign-in error:", error.message);
    showNotification("Sign-in failed: " + error.message, "error");
  }
  return { data, error };
}

async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) {
    console.error("Sign-out error:", error.message);
  } else {
    updateAuthUI(null);
    showNotification("Signed out successfully", "success");
  }
  return { error };
}

async function getCurrentUser() {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  return user;
}

async function onAuthStateChange(callback) {
  supabase.auth.onAuthStateChange((event, session) => {
    callback(session?.user || null);
  });
}

// ============================================
// USER PROFILE FUNCTIONS
// ============================================

async function getOrCreateProfile(user) {
  // Check for existing profile
  let { data: profile, error } = await supabase
    .from("user_profiles")
    .select("*")
    .eq("user_id", user.id)
    .single();

  if (error && error.code === "PGRST116") {
    // Profile doesn't exist, create one
    const { data: newProfile, error: createError } = await supabase
      .from("user_profiles")
      .insert({
        user_id: user.id,
        display_name:
          user.user_metadata?.full_name || user.email?.split("@")[0],
        avatar_url: user.user_metadata?.avatar_url,
        total_exercises: 0,
        exercises_correct: 0,
        streak_count: 0,
        last_activity: new Date().toISOString(),
      })
      .select()
      .single();

    if (createError) {
      console.error("Error creating profile:", createError);
      return null;
    }
    return newProfile;
  }

  return profile;
}

async function getUserStats(userId) {
  const { data, error } = await supabase
    .from("user_profiles")
    .select("total_exercises, exercises_correct, streak_count, last_activity")
    .eq("user_id", userId)
    .single();

  if (error) {
    console.error("Error fetching stats:", error);
    return null;
  }
  return data;
}

async function updateUserStats(userId, isCorrect) {
  // Get current stats
  const { data: current, error: fetchError } = await supabase
    .from("user_profiles")
    .select("total_exercises, exercises_correct, streak_count, last_activity")
    .eq("user_id", userId)
    .single();

  if (fetchError) {
    console.error("Error fetching current stats:", fetchError);
    return;
  }

  const today = new Date().toISOString().split("T")[0];
  const lastActivity = current.last_activity
    ? current.last_activity.split("T")[0]
    : null;

  let newStreak = current.streak_count;
  if (lastActivity !== today) {
    const yesterday = new Date(Date.now() - 86400000)
      .toISOString()
      .split("T")[0];
    newStreak = lastActivity === yesterday ? current.streak_count + 1 : 1;
  }

  const { error: updateError } = await supabase
    .from("user_profiles")
    .update({
      total_exercises: current.total_exercises + 1,
      exercises_correct: current.exercises_correct + (isCorrect ? 1 : 0),
      streak_count: newStreak,
      last_activity: new Date().toISOString(),
    })
    .eq("user_id", userId);

  if (updateError) {
    console.error("Error updating stats:", updateError);
  }
}

// ============================================
// EXERCISE TRACKING
// ============================================

async function saveExerciseAttempt(
  userId,
  exerciseId,
  isCorrect,
  userAnswer,
  timeTaken = null,
) {
  const { error } = await supabase.from("exercise_attempts").insert({
    user_id: userId,
    exercise_id: exerciseId,
    is_correct: isCorrect,
    user_answer: userAnswer,
    time_taken: timeTaken,
  });

  if (error) {
    console.error("Error saving attempt:", error);
    return false;
  }

  await updateUserStats(userId, isCorrect);
  return true;
}

async function getExerciseHistory(userId, exerciseId = null) {
  let query = supabase
    .from("exercise_attempts")
    .select("*")
    .eq("user_id", userId)
    .order("attempted_at", { ascending: false });

  if (exerciseId) {
    query = query.eq("exercise_id", exerciseId);
  }

  const { data, error } = await query.limit(50);

  if (error) {
    console.error("Error fetching history:", error);
    return [];
  }
  return data;
}

// ============================================
// EXAM TRACKING
// ============================================

async function saveExamAttempt(
  userId,
  score,
  totalQuestions,
  timeTaken,
  passed,
) {
  const { data, error } = await supabase
    .from("exam_attempts")
    .insert({
      user_id: userId,
      score: score,
      total_questions: totalQuestions,
      time_taken: timeTaken,
      passed: passed,
    })
    .select()
    .single();

  if (error) {
    console.error("Error saving exam attempt:", error);
    return null;
  }
  return data;
}

async function getExamHistory(userId) {
  const { data, error } = await supabase
    .from("exam_attempts")
    .select("*")
    .eq("user_id", userId)
    .order("attempted_at", { ascending: false })
    .limit(10);

  if (error) {
    console.error("Error fetching exam history:", error);
    return [];
  }
  return data;
}

async function getBestExamScore(userId) {
  const { data, error } = await supabase
    .from("exam_attempts")
    .select("score, total_questions")
    .eq("user_id", userId)
    .order("score", { ascending: false })
    .limit(1)
    .single();

  if (error && error.code !== "PGRST116") {
    console.error("Error fetching best score:", error);
    return null;
  }
  return data;
}

// ============================================
// UI HELPERS
// ============================================

function showNotification(message, type = "info") {
  const notification = document.createElement("div");
  notification.className = `notification notification-${type}`;
  notification.innerHTML = `
    <span>${type === "error" ? "⚠️" : type === "success" ? "✅" : "ℹ️"}</span>
    <span>${message}</span>
  `;
  notification.style.cssText = `
    position: fixed; top: 20px; right: 20px; z-index: 9999;
    padding: 12px 20px; border-radius: 8px; display: flex; align-items: center; gap: 12px;
    font-size: 14px; font-family: 'Inter', sans-serif; box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    background: ${type === "error" ? "#fee2e2" : type === "success" ? "#d1fae5" : "#dbeafe"};
    color: ${type === "error" ? "#dc2626" : type === "success" ? "#059669" : "#2563eb"};
    border: 1px solid ${type === "error" ? "#fca5a5" : type === "success" ? "#6ee7b7" : "#93c5fd"};
  `;
  document.body.appendChild(notification);
  setTimeout(() => notification.remove(), 5000);
}

function updateAuthUI(user) {
  const authContainer = document.getElementById("auth-container");
  const userInfo = document.getElementById("user-info");
  const statsPanel = document.getElementById("stats-panel");

  if (user) {
    if (authContainer) authContainer.style.display = "none";
    if (userInfo) {
      userInfo.style.display = "flex";
      const avatar = userInfo.querySelector(".user-avatar");
      const name = userInfo.querySelector(".user-name");
      if (avatar)
        avatar.src =
          user.user_metadata?.avatar_url ||
          'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="%23666"><circle cx="12" cy="8" r="4"/><path d="M12 14c-6 0-8 3-8 6v2h16v-2c0-3-2-6-8-6z"/></svg>';
      if (name)
        name.textContent =
          user.user_metadata?.full_name || user.email?.split("@")[0] || "User";
    }
    if (statsPanel) statsPanel.style.display = "block";
    loadUserStats(user.id);
  } else {
    if (authContainer) authContainer.style.display = "flex";
    if (userInfo) userInfo.style.display = "none";
    if (statsPanel) statsPanel.style.display = "none";
  }
}

async function loadUserStats(userId) {
  const stats = await getUserStats(userId);
  if (stats) {
    const streakEl = document.getElementById("streak-count");
    const exercisesEl = document.getElementById("exercises-count");
    const accuracyEl = document.getElementById("accuracy-rate");

    if (streakEl) streakEl.textContent = stats.streak_count;
    if (exercisesEl) exercisesEl.textContent = stats.total_exercises;
    if (accuracyEl) {
      const accuracy =
        stats.total_exercises > 0
          ? Math.round((stats.exercises_correct / stats.total_exercises) * 100)
          : 0;
      accuracyEl.textContent = accuracy + "%";
    }
  }
}

// ============================================
// INITIALIZATION
// ============================================

document.addEventListener("DOMContentLoaded", async () => {
  // Check for existing session
  const user = await getCurrentUser();
  if (user) {
    await getOrCreateProfile(user);
    updateAuthUI(user);
  }

  // Listen for auth changes
  onAuthStateChange(async (user) => {
    if (user) {
      await getOrCreateProfile(user);
    }
    updateAuthUI(user);
  });

  // Attach click handlers for auth buttons
  const githubBtn = document.getElementById("github-signin");
  const googleBtn = document.getElementById("google-signin");
  const signoutBtn = document.getElementById("signout-btn");

  if (githubBtn) {
    githubBtn.addEventListener("click", signInWithGitHub);
  }
  if (googleBtn) {
    googleBtn.addEventListener("click", signInWithGoogle);
  }
  if (signoutBtn) {
    signoutBtn.addEventListener("click", signOut);
  }
});
