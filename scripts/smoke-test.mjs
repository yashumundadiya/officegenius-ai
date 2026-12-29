import { spawn } from "node:child_process";

const PORT = 3457;
const BASE = `http://127.0.0.1:${PORT}`;

function assert(cond, msg) {
  if (!cond) {
    console.error("FAIL:", msg);
    process.exitCode = 1;
  } else {
    console.log("PASS:", msg);
  }
}

async function waitForServer() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`${BASE}/api/health`);
      if (r.ok) return true;
    } catch {}
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

const server = spawn("node", ["node_modules/next/dist/bin/next", "start", "-p", String(PORT), "-H", "127.0.0.1"], {
  stdio: ["ignore", "pipe", "pipe"],
});

try {
  const ready = await waitForServer();
  if (!ready) throw new Error("Server did not start in time");

  // 1. Health & seed counts
  const health = await (await fetch(`${BASE}/api/health`)).json();
  console.log("Health counts:", health.counts);
  assert(health.status === "ok", "Health status ok");
  assert(health.counts.excel >= 100, `Excel count >= 100 (${health.counts.excel})`);
  assert(health.counts.word === 32, `Word count === 32 (${health.counts.word})`);
  assert(health.counts.powerpoint === 25, `PowerPoint count === 25 (${health.counts.powerpoint})`);
  assert(health.counts.tutorials >= 9, `Tutorials seeded (${health.counts.tutorials})`);
  assert(health.counts.faqs >= 15, `FAQs seeded (${health.counts.faqs})`);
  assert(health.counts.quizQuestions >= 25, `Quizzes seeded (${health.counts.quizQuestions})`);

  // 2. Smart Search (natural language)
  const s1 = await (await fetch(`${BASE}/api/search?q=${encodeURIComponent("Find total salary")}`)).json();
  const s1Titles = s1.content.slice(0, 5).map((i) => i.title);
  assert(s1Titles.includes("SUM") && s1Titles.includes("SUMIF"), `Search 'Find total salary' ranks SUM/SUMIF (${s1Titles.join(", ")})`);

  const s2 = await (await fetch(`${BASE}/api/search?q=${encodeURIComponent("Find employee salary using ID")}`)).json();
  const s2Titles = s2.content.slice(0, 5).map((i) => i.title);
  assert(s2Titles.includes("XLOOKUP") && s2Titles.includes("VLOOKUP"), `Search 'employee salary using ID' ranks XLOOKUP/VLOOKUP (${s2Titles.join(", ")})`);

  const sug = await (await fetch(`${BASE}/api/search?suggest=1&q=xlook`)).json();
  assert(sug.suggestions.includes("XLOOKUP"), `Autocomplete suggests XLOOKUP`);

  // 3. Content CRUD
  const createRes = await fetch(`${BASE}/api/content`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      application_type: "excel",
      category: "Lookup",
      title: "SMOKE_TEST_FN",
      description: "Temporary smoke test entry.",
      syntax: "SMOKE_TEST_FN(x)",
      example: "=SMOKE_TEST_FN(1)",
      explanation: "Verifies full database write/update/delete lifecycle.",
      difficulty: "beginner",
    }),
  });
  assert(createRes.status === 201, "POST /api/content created 201");
  const created = (await createRes.json()).item;
  const patchRes = await fetch(`${BASE}/api/content/${created.content_id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ description: "Updated smoke test description." }),
  });
  assert(patchRes.status === 200 && (await patchRes.json()).item.description.includes("Updated"), "PATCH /api/content updated");
  const delRes = await fetch(`${BASE}/api/content/${created.content_id}`, { method: "DELETE" });
  assert(delRes.status === 200, "DELETE /api/content cleaned up");

  // 4. AI Tutor (English & Hindi)
  const tutorRes = await fetch(`${BASE}/api/ai/tutor`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: "Explain VLOOKUP with example", language: "en", appContext: "excel" }),
  });
  const tutorData = await tutorRes.json();
  assert(tutorRes.status === 200 && tutorData.item.ai_response.includes("VLOOKUP"), "AI Tutor EN responds cleanly");

  const tutorHi = await fetch(`${BASE}/api/ai/tutor`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: "SUMIF kaise use kare", language: "hi", appContext: "excel" }),
  });
  assert(tutorHi.status === 200, "AI Tutor Hindi responds cleanly");

  // 5. Photo Solver real PNG upload + magic-byte rejection of fake PNG
  const fakeFd = new FormData();
  fakeFd.append("image", new Blob(["not an image"], { type: "image/png" }), "fake.png");
  const fakeRes = await fetch(`${BASE}/api/ai/solve-image`, { method: "POST", body: fakeFd });
  assert(fakeRes.status === 400, "Photo Solver rejects spoofed non-image magic bytes");

  const tinyPngBase64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
  const realFd = new FormData();
  realFd.append("image", new Blob([Buffer.from(tinyPngBase64, "base64")], { type: "image/png" }), "test.png");
  realFd.append("question", "Excel shows #VALUE! error");
  const realRes = await fetch(`${BASE}/api/ai/solve-image`, { method: "POST", body: realFd });
  const realData = await realRes.json();
  assert(realRes.status === 200 && realData.item.image_url?.startsWith("/api/uploads/"), "Photo Solver validates & stores real PNG");

  const imgFetch = await fetch(`${BASE}${realData.item.image_url}`);
  assert(imgFetch.status === 200 && imgFetch.headers.get("content-type") === "image/png", "Uploaded image serves safely");

  // 6. Practice Quiz & Formula grader
  const prac = await (await fetch(`${BASE}/api/practice?app=excel`)).json();
  const sumQ = prac.questions.find((q) => q.question_type === "formula" && q.correct_answer.includes("SUM"));
  assert(Boolean(sumQ), "Found SUM formula challenge");
  const gradeOk = await (await fetch(`${BASE}/api/practice`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ quizId: sumQ.quiz_id, answer: "  sum( b2:b10 ) " }),
  })).json();
  assert(gradeOk.isCorrect === true, "Formula grader accepts normalized lowercase/spaced formula");

  const gradeBad = await (await fetch(`${BASE}/api/practice`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ quizId: sumQ.quiz_id, answer: "=AVERAGE(B2:B10)" }),
  })).json();
  assert(gradeBad.isCorrect === false, "Formula grader rejects wrong formula");

  // 7. Auth flow
  const testEmail = `smoke-${Date.now()}@officegenius.test`;
  const regRes = await fetch(`${BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Smoke Tester", email: testEmail, password: "StrongPassword123!" }),
  });
  assert(regRes.status === 201, "Auth register returns 201");
  const cookieHeader = regRes.headers.get("set-cookie") ?? "";
  const meRes = await (await fetch(`${BASE}/api/auth/me`, { headers: { cookie: cookieHeader } })).json();
  assert(meRes.user?.email === testEmail, "Auth /me validates signed session cookie");

  const loginRes = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: testEmail, password: "WrongPassword" }),
  });
  assert(loginRes.status === 401, "Auth login rejects wrong password");

  // 8. Updates endpoint
  const upd = await (await fetch(`${BASE}/api/updates`)).json();
  assert(Array.isArray(upd.pendingUpdates) && upd.pendingUpdates.length > 0, "Pending updates queue populated");

  // 9. All 10 UI routes render 200 HTML
  const routes = ["/", "/excel", "/word", "/powerpoint", "/solver", "/tutor", "/practice", "/library", "/updates", "/auth"];
  for (const route of routes) {
    const res = await fetch(`${BASE}${route}`);
    assert(res.status === 200, `Page ${route} returns HTTP 200`);
  }
} finally {
  server.kill("SIGTERM");
}
