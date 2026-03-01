// Basic configuration
const API_BASE_URL = "http://localhost:8000";

// DOM elements
const el = {
    setupScreen: document.getElementById("setup-screen"),
    activeInterview: document.getElementById("active-interview"),
    resultsScreen: document.getElementById("results-screen"),
    questionText: document.getElementById("current-question-text"),
    currentQ: document.getElementById("q-current"),
    progressBar: document.getElementById("interview-progress"),
    subtitles: document.getElementById("subtitles"),
    recordingIndicator: document.getElementById("mic-indicator"),
    silenceStatus: document.getElementById("silence-status"),
    faceStatus: document.getElementById("face-status"),
    eyeStatus: document.getElementById("eye-status"),
    movementStatus: document.getElementById("movement-status"),
    timer: document.getElementById("timer"),
    candidateVideo: document.getElementById("candidate-video"),
    skillScoreBar: document.getElementById("skill-score-bar"),
    confidenceScoreBar: document.getElementById("confidence-score-bar"),
    communicationScoreBar: document.getElementById("communication-score-bar"),
    bodyScoreBar: document.getElementById("body-score-bar"),
    skillScoreText: document.getElementById("skill-score-text"),
    confidenceScoreText: document.getElementById("confidence-score-text"),
    communicationScoreText: document.getElementById("communication-score-text"),
    bodyScoreText: document.getElementById("body-score-text"),
    overallRatingValue: document.getElementById("overall-rating-value"),
    suggestionsList: document.getElementById("suggestions-list"),
    startBtn: document.getElementById("start-btn"),
    skipBtn: document.getElementById("skip-btn"),
    nextBtn: document.getElementById("next-btn"),
    endBtn: document.getElementById("end-interview-btn")
};

// Speech recognition setup
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const recognition = SpeechRecognition ? new SpeechRecognition() : null;
if (recognition) {
    recognition.lang = "en-US";
    recognition.interimResults = true;
    recognition.continuous = true;
}

const synth = window.speechSynthesis;

// State
let questions = [];
let currentQuestionIndex = 0;
let totalQuestions = 0;
let interviewStartTimestamp = null;
let questionStartTimestamp = null;
let currentTranscript = "";
let speechStartTimestamp = null;
let speechEndTimestamp = null;
let lastSpeechEventTime = null;
let pauseTimestamps = [];
let silenceMonitorInterval = null;
let questionTimeoutTimer = null;
let bodySampleInterval = null;
let movementSamples = [];
let faceVisibleSamples = [];
let eyesClosedSamples = [];
const perQuestionResults = [];
let timerInterval;

function formatSeconds(totalSeconds) {
    const m = Math.floor(totalSeconds / 60).toString().padStart(2, "0");
    const s = Math.floor(totalSeconds % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
}

function updateTimer() {
    if (!interviewStartTimestamp) return;
    const elapsedSec = (Date.now() - interviewStartTimestamp) / 1000;
    el.timer.textContent = formatSeconds(elapsedSec);
}

function setAISpeaking(isSpeaking) {
    const orb = document.getElementById("ai-orb-element");
    if (orb) {
        if (isSpeaking) {
            orb.classList.add("speaking");
        } else {
            orb.classList.remove("speaking");
        }
    }
    if (window.Avatar3D && typeof window.Avatar3D.setTalking === "function") {
        window.Avatar3D.setTalking(isSpeaking);
    }
}

function speakText(text, onEnd) {
    if (!("speechSynthesis" in window)) {
        console.warn("SpeechSynthesis not supported");
        if (onEnd) onEnd();
        return;
    }
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.0;
    utterance.onstart = () => setAISpeaking(true);
    utterance.onend = () => {
        setAISpeaking(false);
        if (onEnd) onEnd();
    };
    synth.speak(utterance);
}

async function apiPost(path, body) {
    const headers = { "Content-Type": "application/json" };
    const token = localStorage.getItem("token");
    if (token) {
        headers["Authorization"] = `Bearer ${token}`;
    }

    const res = await fetch(`${API_BASE_URL}${path}`, {
        method: "POST",
        headers: headers,
        body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`API error ${res.status}`);
    return res.json();
}

function updateProgress() {
    el.currentQ.textContent = currentQuestionIndex + 1;
    const pct = ((currentQuestionIndex + 1) / totalQuestions) * 100;
    el.progressBar.style.width = `${Math.min(100, pct)}%`;
}

function resetAnswerState() {
    currentTranscript = "";
    speechStartTimestamp = null;
    speechEndTimestamp = null;
    lastSpeechEventTime = null;
    pauseTimestamps = [];
    movementSamples = [];
    faceVisibleSamples = [];
    eyesClosedSamples = [];
    if (el.subtitles) el.subtitles.textContent = "";
    el.silenceStatus.textContent = "Listening...";
    el.silenceStatus.style.color = "#10b981";
}

function startSilenceMonitor() {
    stopSilenceMonitor();
    silenceMonitorInterval = setInterval(() => {
        if (!questionStartTimestamp) return;

        if (!lastSpeechEventTime) {
            // Mute timeout logic: If student is totally mute for 20 seconds from the start
            const timeSinceStart = Date.now() - questionStartTimestamp;
            if (timeSinceStart > 20000) {
                el.silenceStatus.textContent = "Mute Timeout";
                el.silenceStatus.style.color = "#ef4444";
                speakText("You have been silent for too long. Let's move to the next question.", () => concludeAnswer("no-answer"));
                stopSilenceMonitor();
            }
        } else {
            const gapMs = Date.now() - lastSpeechEventTime;
            // Increased to 12 seconds to prevent cutting users off early
            if (gapMs > 12000) {
                el.silenceStatus.textContent = "Silence detected";
                el.silenceStatus.style.color = "#f59e0b";
                concludeAnswer("silence");
            } else {
                el.silenceStatus.textContent = "Listening...";
                el.silenceStatus.style.color = "#10b981";
            }
        }
    }, 500);
}

function stopSilenceMonitor() {
    if (silenceMonitorInterval) {
        clearInterval(silenceMonitorInterval);
        silenceMonitorInterval = null;
    }
}

function startQuestionTimeout() {
    clearQuestionTimeout();
    questionTimeoutTimer = setTimeout(() => {
        const hasSpeech = currentTranscript.trim().length > 0;
        if (!hasSpeech) {
            speakText("Let's move to the next question.", () => concludeAnswer("no-answer"));
        } else {
            concludeAnswer("timeout");
        }
    }, 80000); // 80 seconds timeout instead of 25
}

function clearQuestionTimeout() {
    if (questionTimeoutTimer) {
        clearTimeout(questionTimeoutTimer);
        questionTimeoutTimer = null;
    }
}

async function initWebcam() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({
            video: { width: 640, height: 360 },
            audio: true,
        });
        el.candidateVideo.srcObject = stream;
        startBodySampling(el.candidateVideo);
    } catch (err) {
        console.error("Error accessing webcam", err);
        el.faceStatus.textContent = "Camera blocked";
        el.faceStatus.style.color = "#ef4444";
    }
}

function startBodySampling(videoEl) {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    let lastFrameData = null;
    let consecutiveEyesClosed = 0;
    let lastEyeWarningTime = 0;

    bodySampleInterval = setInterval(() => {
        if (videoEl.readyState < 2) return;
        const vw = videoEl.videoWidth;
        const vh = videoEl.videoHeight;
        if (!vw || !vh) return;

        const rw = Math.floor(vw * 0.35);
        const rh = Math.floor(vh * 0.35);
        const rx = Math.floor((vw - rw) / 2);
        const ry = Math.floor((vh - rh) / 3);

        canvas.width = rw;
        canvas.height = rh;
        ctx.drawImage(videoEl, rx, ry, rw, rh, 0, 0, rw, rh);
        const frame = ctx.getImageData(0, 0, rw, rh);
        const data = frame.data;

        let brightnessSum = 0;
        let diffSum = 0;

        // Upper third crop for 'eyes' heuristic
        const eyeZoneHeight = Math.floor(rh * 0.35);
        let eyeZoneBrightnessSum = 0;

        for (let i = 0; i < data.length; i += 4) {
            const pixelIndex = i / 4;
            const y = Math.floor(pixelIndex / rw);

            const r = data[i], g = data[i + 1], b = data[i + 2];
            const pxBrightness = (r + g + b) / 3;
            brightnessSum += pxBrightness;

            if (y < eyeZoneHeight) {
                eyeZoneBrightnessSum += pxBrightness;
            }

            if (lastFrameData) {
                const dr = r - lastFrameData[i];
                const dg = g - lastFrameData[i + 1];
                const db = b - lastFrameData[i + 2];
                diffSum += Math.sqrt(dr * dr + dg * dg + db * db);
            }
        }

        const pixelCount = data.length / 4;
        const eyeZonePixelCount = rw * eyeZoneHeight;

        const avgBrightness = brightnessSum / pixelCount;
        const avgEyeBrightness = eyeZoneBrightnessSum / eyeZonePixelCount;
        const avgDiff = lastFrameData ? diffSum / pixelCount : 0;

        const faceVisible = avgBrightness > 30;
        const movementLevel = Math.min(1.5, avgDiff / 40);

        // Simple heuristic: if eye area is significantly darker relative to rest of face or absolute scale
        // and face is visible, assume eyes might be closed / looking down. This is an approximation.
        let eyesClosed = false;
        // Tuned heuristic to track if the upper face is darker relative to the lower face
        if (faceVisible && avgEyeBrightness < (avgBrightness * 0.72)) {
            eyesClosed = true;
        }

        if (eyesClosed) {
            consecutiveEyesClosed++;
            if (consecutiveEyesClosed >= 4 && Date.now() - lastEyeWarningTime > 15000) {
                // Give audio warning if eyes closed continuously for 4 frames (~1.4 seconds)
                speakText("Please keep your eyes focused on the camera.");
                lastEyeWarningTime = Date.now();
                consecutiveEyesClosed = 0; // reset
            }
        } else {
            consecutiveEyesClosed = 0;
        }

        faceVisibleSamples.push(faceVisible);
        movementSamples.push(movementLevel);
        eyesClosedSamples.push(eyesClosed);

        if (el.faceStatus) {
            el.faceStatus.textContent = faceVisible ? "Face visible" : "Not visible";
            el.faceStatus.style.color = faceVisible ? "#10b981" : "#ef4444";
        }

        if (el.eyeStatus && faceVisible) {
            el.eyeStatus.textContent = eyesClosed ? "Eyes Closed / Down" : "Good Contact";
            el.eyeStatus.style.color = eyesClosed ? "#ef4444" : "#10b981";
        } else if (el.eyeStatus) {
            el.eyeStatus.textContent = "Waiting...";
            el.eyeStatus.style.color = "#f59e0b";
        }

        if (el.movementStatus) {
            if (movementLevel < 0.08) {
                el.movementStatus.textContent = "Very still";
                el.movementStatus.style.color = "#f59e0b";
            } else if (movementLevel > 0.6) {
                el.movementStatus.textContent = "Very active";
                el.movementStatus.style.color = "#f59e0b";
            } else {
                el.movementStatus.textContent = "Natural";
                el.movementStatus.style.color = "#10b981";
            }
        }
        lastFrameData = frame.data.slice();
    }, 350);
}

function stopBodySampling() {
    if (bodySampleInterval) {
        clearInterval(bodySampleInterval);
        bodySampleInterval = null;
    }
}

function getBodyMetricsForAnswer() {
    if (!movementSamples.length) return { faceVisible: false, headMovement: 0.0, eyesClosed: false };
    const avgMovement = movementSamples.reduce((a, b) => a + b, 0) / movementSamples.length;
    const visibleCount = faceVisibleSamples.filter(Boolean).length;
    const faceVisible = (visibleCount / faceVisibleSamples.length) > 0.5;

    let eyesClosedCount = eyesClosedSamples.filter(Boolean).length;
    let eyesClosed = (eyesClosedCount / eyesClosedSamples.length) > 0.4; // 40% of time eyes closed = true penalty

    return { faceVisible, headMovement: avgMovement, eyesClosed };
}

if (recognition) {
    recognition.onresult = (event) => {
        let interimTranscript = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
            const result = event.results[i];
            if (result.isFinal) {
                currentTranscript += result[0].transcript + " ";
                speechEndTimestamp = Date.now();
            } else {
                interimTranscript += result[0].transcript;
            }
        }
        if (!speechStartTimestamp) speechStartTimestamp = Date.now();
        lastSpeechEventTime = Date.now();

        el.subtitles.innerHTML = `<span style="opacity:0.7">${currentTranscript}</span> <span style="color:#60a5fa">${interimTranscript}</span>`;

        if (pauseTimestamps.length === 0 && currentTranscript.trim().length > 0) {
            pauseTimestamps.push(Date.now());
        }
    };
    recognition.onend = () => { };
}

async function concludeAnswer(reason) {
    stopSilenceMonitor();
    clearQuestionTimeout();

    if (recognition) {
        try { recognition.stop(); } catch (e) { }
    }

    if (!speechStartTimestamp) speechStartTimestamp = questionStartTimestamp || Date.now();
    if (!speechEndTimestamp) speechEndTimestamp = Date.now();

    const transcript = (currentTranscript || "").trim();
    const bodyMetrics = getBodyMetricsForAnswer();

    try {
        const question = questions[currentQuestionIndex];
        if (question) {
            const res = await apiPost("/submit-answer", {
                question_id: question.id,
                transcript,
                speech_start: speechStartTimestamp,
                speech_end: speechEndTimestamp,
                pause_timestamps: pauseTimestamps,
                face_visible: bodyMetrics.faceVisible,
                head_movement_level: bodyMetrics.headMovement,
                eyes_closed: bodyMetrics.eyesClosed
            });

            perQuestionResults.push({
                question_id: res.question_id,
                confidence_score: res.confidence.confidence_score,
                fluency_score: res.confidence.fluency_score,
                communication_rating: res.confidence.communication_rating,
                skill_score: res.skill.skill_score,
                body_language_score: res.body_language.body_language_score,
            });
        }
    } catch (err) {
        console.error("Error submitting answer", err);
    }

    if (currentQuestionIndex + 1 >= totalQuestions) {
        await finishInterview();
    } else {
        currentQuestionIndex += 1;
        await askCurrentQuestion();
    }
}

async function askCurrentQuestion() {
    resetAnswerState();
    updateProgress();

    const question = questions[currentQuestionIndex];
    el.questionText.textContent = `"${question.question}"`;
    questionStartTimestamp = Date.now();

    speakText(question.question, () => {
        questionStartTimestamp = Date.now();
        if (recognition) {
            try {
                recognition.start();
            } catch (e) {
                console.warn("Recognition start overlap issues.", e);
            }
        }
        startSilenceMonitor();
        startQuestionTimeout();
    });
}
function animateScores(report) {
    el.activeInterview.style.display = 'none';
    el.resultsScreen.style.display = 'block';

    const { skill_score, confidence_score, communication_score, body_language_score } = report;

    requestAnimationFrame(() => {
        el.skillScoreBar.style.width = `${skill_score}%`;
        el.confidenceScoreBar.style.width = `${confidence_score}%`;
        el.communicationScoreBar.style.width = `${communication_score}%`;
        el.bodyScoreBar.style.width = `${body_language_score}%`;
    });

    el.skillScoreText.textContent = `${skill_score}/100`;
    el.confidenceScoreText.textContent = `${confidence_score}/100`;
    el.communicationScoreText.textContent = `${communication_score}/100`;
    el.bodyScoreText.textContent = `${body_language_score}/100`;

    let start = null;
    const target = report.overall_rating;

    function tick(timestamp) {
        if (!start) start = timestamp;
        const progress = Math.min(1, (timestamp - start) / 900);
        const value = Math.floor(progress * target);
        el.overallRatingValue.textContent = value;
        if (progress < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);

    el.suggestionsList.innerHTML = "";
    report.improvement_suggestions.forEach((s) => {
        const li = document.createElement("li");
        li.textContent = s;
        el.suggestionsList.appendChild(li);
    });
}

async function finishInterview() {
    setAISpeaking(false);
    stopBodySampling();
    clearInterval(timerInterval);

    try {
        const report = await apiPost("/generate-report", {
            per_question_results: perQuestionResults,
        });

        // Save to Database
        try {
            await apiPost("/interview/save", {
                score: report.overall_rating,
                feedback: JSON.stringify(report.improvement_suggestions)
            });
        } catch (saveErr) {
            console.error("Warning: Failed to persist interview to history database", saveErr);
        }

        animateScores(report);
    } catch (err) {
        console.error("Error generating report", err);
    }
}

el.startBtn.addEventListener("click", async () => {
    el.setupScreen.style.display = 'none';
    el.activeInterview.style.display = 'flex';

    await initWebcam();
    const avatarCanvas = document.getElementById("avatar-canvas");
    if (window.Avatar3D && avatarCanvas) {
        window.Avatar3D.initAvatar(avatarCanvas);
    }

    try {
        const startRes = await apiPost("/start-interview", {});
        totalQuestions = startRes.total_questions;

        const headers = {};
        const token = localStorage.getItem("token");
        if (token) headers["Authorization"] = `Bearer ${token}`;

        const questionRes = await fetch(`${API_BASE_URL}/questions`, { headers });
        const questionJson = await questionRes.json();
        questions = questionJson.questions;

        currentQuestionIndex = 0;
        perQuestionResults.length = 0;
        interviewStartTimestamp = Date.now();
        timerInterval = setInterval(updateTimer, 1000);

        await askCurrentQuestion();
    } catch (err) {
        console.error("Start interview failed", err);
        el.questionText.textContent = "Unable to connect to AI Engine.";
    }
});

if (el.skipBtn) el.skipBtn.addEventListener("click", () => concludeAnswer("skip"));
if (el.nextBtn) el.nextBtn.addEventListener("click", () => concludeAnswer("next"));
if (el.endBtn) el.endBtn.addEventListener("click", () => {
    finishInterview();
});

// Load History on Page Load
document.addEventListener("DOMContentLoaded", async () => {
    const listEl = document.getElementById("interview-history-list");
    if (!listEl) return;

    try {
        const token = localStorage.getItem("token");
        if (!token) {
            listEl.innerHTML = "<p>Please log in to view history.</p>";
            return;
        }

        const res = await fetch(`${API_BASE_URL}/interview/my`, {
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        if (!res.ok) throw new Error("Failed to fetch history");

        const data = await res.json();
        const historyArr = data.data || [];

        if (historyArr.length === 0) {
            listEl.innerHTML = "<p style='color:var(--text-secondary);'>No previous interviews taken.</p>";
        } else {
            let html = "";
            historyArr.slice(0, 10).reverse().forEach(session => {
                const date = new Date(session.created_at).toLocaleDateString();
                const score = session.score;
                let color = "var(--text-secondary)";
                if (score >= 80) color = "#10b981";
                else if (score >= 60) color = "#f59e0b";
                else if (score > 0) color = "#ef4444";

                html += `
                    <div style="background:var(--white); padding:1rem; border-radius:8px; border:1px solid var(--border); display:flex; justify-content:space-between; align-items:center;">
                        <div>
                            <p style="margin:0; font-weight:600; color:var(--dark-blue);">Mock Session</p>
                            <p style="margin:0; font-size:0.85rem; color:var(--text-secondary);">${date}</p>
                        </div>
                        <div style="font-size:1.2rem; font-weight:bold; color:${color};">
                            ${score}
                        </div>
                    </div>
                `;
            });
            listEl.innerHTML = html;
        }
    } catch (e) {
        console.warn("Failed to load interview history", e);
        listEl.innerHTML = "<p style='color:var(--text-secondary);'>Failed to load history.</p>";
    }
});

