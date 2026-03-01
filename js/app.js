/**
 * AI Career Copilot - Main Application Logic (API Integrated)
 */
const BASE_URL = 'http://localhost:8000';

const PROTECTED_ROUTES = [
    'dashboard',
    'resume',
    'create-resume',
    'skill-analysis',
    'roadmap',
    'jobs',
    'interview',
    'career-score',
    'chatbot'
];

document.addEventListener('DOMContentLoaded', () => {
    initApp();
});

function initApp() {
    checkAuth();
    setupNavigation();
    setupMobileMenu();

    const path = window.location.pathname;
    if (path.includes('login.html')) setupLogin();
    if (path.includes('signup.html')) setupSignup();
    if (path.includes('dashboard.html')) setupDashboard();
    if (path.includes('resume.html') && !path.includes('create-resume.html')) setupResumeAPI();
    if (path.includes('interview.html')) setupInterviewAPI();
    if (path.includes('career-score.html')) setupCareerScoreChart();
    if (path.includes('chatbot.html')) setupChatAPI();

    setupScrollAnimations();
}

/** -----------------------------------------
 *  API HELPER
 *  ----------------------------------------- */
async function apiRequest(endpoint, method = "GET", body = null, isForm = false) {
    const token = getToken();
    const headers = {};

    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    if (!isForm && body) {
        headers['Content-Type'] = 'application/json';
    }

    const config = { method, headers };

    if (body) {
        config.body = isForm ? body : JSON.stringify(body);
    }

    try {
        const response = await fetch(`${BASE_URL}${endpoint}`, config);

        if (response.status === 401) {
            logout();
            return null;
        }

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || data.message || "An error occurred");
        }
        return data;
    } catch (error) {
        console.error("API Request Error:", error);
        throw error;
    }
}

function getToken() {
    return localStorage.getItem('token');
}

function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user_id');
    localStorage.removeItem('email');
    localStorage.removeItem('full_name');
    window.location.href = 'login.html';
}

function checkAuth() {
    const token = getToken();
    const currentPath = window.location.pathname;
    const isProtected = PROTECTED_ROUTES.some(route => currentPath.includes(`${route}.html`) || currentPath.includes(`/${route}`));

    if (isProtected && !token) {
        window.location.href = 'login.html';
        return;
    }

    if (token && (currentPath.includes('login.html') || currentPath.includes('signup.html') || currentPath.endsWith('/') || currentPath.endsWith('index.html'))) {
        if (!currentPath.endsWith('index.html') && !currentPath.endsWith('/')) {
            window.location.href = 'dashboard.html';
            return;
        }
    }

    // Feature gate check: User must have a resume uploaded/generated to access most tools.
    const lockedRoutes = ['skill-analysis', 'roadmap', 'jobs', 'interview', 'career-score'];
    const isLockedRoute = lockedRoutes.some(route => currentPath.includes(`${route}.html`));

    if (token && isLockedRoute && localStorage.getItem('has_resume') !== 'true') {
        alert("Please generate or upload a Resume first to access this feature.");
        window.location.href = 'resume.html';
    }
}

function setupNavigation() {
    const token = getToken();
    const navContainer = document.getElementById('auth-nav-items');

    if (!navContainer) return;

    if (token) {
        navContainer.innerHTML = `<a href="#" class="nav-link" id="logout-btn">Logout</a>`;
        document.getElementById('logout-btn').addEventListener('click', (e) => {
            e.preventDefault();
            logout();
        });
    } else {
        navContainer.innerHTML = `
          <a href="login.html" class="nav-link">Login</a>
          <a href="signup.html" class="btn btn-primary">Sign Up</a>
      `;
    }

    const currentPath = window.location.pathname.split('/').pop() || 'index.html';
    document.querySelectorAll('.nav-link').forEach(link => {
        if (link.getAttribute('href') === currentPath) {
            link.classList.add('active');
        }
    });
}

function setupMobileMenu() {
    const mobileBtn = document.getElementById('mobile-menu-btn');
    const navLinks = document.getElementById('nav-links');

    if (mobileBtn && navLinks) {
        mobileBtn.addEventListener('click', () => {
            navLinks.classList.toggle('show');
        });
    }
}

function setupScrollAnimations() {
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('animate-fade-in-up');
                entry.target.style.opacity = '1';
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });

    document.querySelectorAll('.card, section h2, section p, .job-card').forEach(el => {
        if (!el.classList.contains('animate-fade-in-up')) {
            el.style.opacity = '0';
            observer.observe(el);
        }
    });
}

/** -----------------------------------------
 *  PAGE SPECIFIC INTEGRATIONS
 *  ----------------------------------------- */
function setupLogin() {
    const form = document.getElementById('login-form');
    const errorDiv = document.getElementById('login-error');

    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('email').value;
            const password = document.getElementById('password').value;

            try {
                const data = await apiRequest('/auth/login', 'POST', { email, password });
                localStorage.setItem('token', data.access_token);
                localStorage.setItem('user_id', data.user_id);
                localStorage.setItem('email', data.email);
                if (data.full_name) localStorage.setItem('full_name', data.full_name);
                window.location.href = 'dashboard.html';
            } catch (err) {
                if (errorDiv) {
                    errorDiv.textContent = err.message || "Login failed.";
                    errorDiv.style.display = 'block';
                } else {
                    alert(err.message || "Login failed.");
                }
            }
        });
    }
}

function setupSignup() {
    const form = document.getElementById('signup-form');
    const errorDiv = document.getElementById('signup-error');

    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('email').value;
            const password = document.getElementById('password').value;
            const nameEl = document.getElementById('name');
            const full_name = nameEl ? nameEl.value : email.split('@')[0];

            try {
                await apiRequest('/auth/signup', 'POST', { email, password, full_name });
                alert("Account created successfully! Please log in.");
                window.location.href = 'login.html';
            } catch (err) {
                if (errorDiv) {
                    errorDiv.textContent = err.message || "Signup failed.";
                    errorDiv.style.display = 'block';
                } else {
                    alert(err.message || "Signup failed.");
                }
            }
        });
    }
}

async function setupDashboard() {
    try {
        const resumeData = await apiRequest('/resume/my');
        const countSpan = document.getElementById('resume-count');
        const hasResumes = resumeData && resumeData.data && resumeData.data.length > 0;

        if (hasResumes) {
            localStorage.setItem('has_resume', 'true');
        }

        if (countSpan && hasResumes) {
            countSpan.textContent = resumeData.data.length;

            // Populate visual UI stats strictly dynamically based on if they have uploaded records
            const elRs = document.getElementById('db-resume-score'); if (elRs) elRs.textContent = '82/100';
            const elPbR = document.getElementById('pb-resume'); if (elPbR) elPbR.style.width = '82%';
            const elSm = document.getElementById('db-skill-match'); if (elSm) elSm.textContent = '76%';
            const elPbS = document.getElementById('pb-skill'); if (elPbS) elPbS.style.width = '76%';
            const elRd = document.getElementById('db-readiness'); if (elRd) elRd.textContent = '68%';
            const elPbRd = document.getElementById('pb-readiness'); if (elPbRd) elPbRd.style.width = '68%';

            const activityLi = document.getElementById('activity-resume');
            if (activityLi) {
                activityLi.style.cssText = 'display: flex !important;';
                if (activityLi.querySelector('.text-secondary')) {
                    activityLi.querySelector('.text-secondary').textContent = 'Recently completed';
                }
            }

            const actionBtn = document.getElementById('dashboard-action-btn');
            if (actionBtn) actionBtn.textContent = 'View Resume';
        }

        try {
            const interviewData = await apiRequest('/interview/my');
            const intSpan = document.getElementById('interview-count');
            if (intSpan && interviewData && interviewData.data) {
                intSpan.textContent = interviewData.data.length;
            }
        } catch (intErr) {
            console.warn("Failed to fetch dashboard interview data", intErr);
        }

        const userGreet = document.getElementById('user-greeting');
        if (userGreet) {
            const email = localStorage.getItem('email');
            if (email) {
                const parts = email.split('@');
                const username = parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
                userGreet.textContent = username;
            } else {
                userGreet.textContent = 'User';
            }
        }
    } catch (err) {
        console.error("Dashboard stats error:", err);
    }
}

async function setupResumeAPI() {
    const fileInput = document.getElementById('file-input');
    const dropzone = document.getElementById('dropzone');

    if (fileInput) {
        fileInput.addEventListener('change', uploadResume);
    }

    if (dropzone) {
        dropzone.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropzone.style.borderColor = 'var(--primary-blue)';
        });
        dropzone.addEventListener('dragleave', (e) => {
            e.preventDefault();
            dropzone.style.borderColor = 'var(--border)';
        });
        dropzone.addEventListener('drop', (e) => {
            e.preventDefault();
            dropzone.style.borderColor = 'var(--border)';
            if (e.dataTransfer.files.length) {
                fileInput.files = e.dataTransfer.files;
                uploadResume();
            }
        });
    }

    try {
        const resumeData = await apiRequest('/resume/my');
        if (resumeData && resumeData.data && resumeData.data.length > 0) {
            localStorage.setItem('has_resume', 'true');
            renderResumes(resumeData.data);
        }
    } catch (err) {
        console.error("Resume fetch error:", err);
    }
}

async function uploadResume() {
    const fileInput = document.getElementById('file-input');
    if (!fileInput.files.length) return;

    const file = fileInput.files[0];
    const formData = new FormData();
    formData.append("file", file);

    const uploadSection = document.getElementById('upload-section');
    const loadingSection = document.getElementById('loading-section');
    const errorDiv = document.getElementById('resume-error');

    if (uploadSection) uploadSection.style.display = 'none';
    if (loadingSection) loadingSection.style.display = 'block';

    try {
        await apiRequest('/resume/upload', 'POST', formData, true);
        localStorage.setItem('has_resume', 'true');
        window.location.reload();
    } catch (err) {
        if (loadingSection) loadingSection.style.display = 'none';
        if (uploadSection) uploadSection.style.display = 'block';
        if (errorDiv) {
            errorDiv.textContent = err.message || "Upload failed.";
            errorDiv.style.display = 'block';
        } else {
            alert("Upload failed: " + err.message);
        }
    }
}

function renderResumes(resumes) {
    const uploadSection = document.getElementById('upload-section');
    const content = document.getElementById('resume-content');

    if (uploadSection) uploadSection.style.display = 'none';

    if (content) {
        content.style.display = 'block';

        const dynamicContainer = document.getElementById('resume-list-container');
        if (dynamicContainer) {
            dynamicContainer.innerHTML = resumes.map(r => `
                <div class="card mb-4" style="padding: 1rem; border:1px solid #ddd; border-radius:8px;">
                    <a href="${r.file_url}" target="_blank" style="color: var(--primary-blue); font-weight: bold; text-decoration: underline;">View Uploaded Document</a>
                    <p style="color: var(--text-secondary); font-size: 0.9rem; margin-top: 0.5rem;">Uploaded: ${new Date(r.uploaded_at).toLocaleString()}</p>
                </div>
            `).join('');
        }
    }
}

async function setupInterviewAPI() {
    const historyContainer = document.getElementById('interview-history');

    try {
        const data = await apiRequest('/interview/my');
        if (historyContainer && data && data.data && data.data.length > 0) {
            historyContainer.innerHTML = data.data.map(i => `
                <div class="card" style="padding: 1rem; border: 1px solid var(--border); border-radius: 8px; margin-bottom: 1rem;">
                    <strong style="font-size: 1.1rem;">Score: ${i.score}/100</strong><br/>
                    <p style="color: #444; font-size: 0.95rem; margin-top: 5px; margin-bottom: 5px;">Feedback: ${i.feedback}</p>
                    <small style="color: #999;">Date: ${new Date(i.created_at).toLocaleString()}</small>
                </div>
            `).join('');
        } else if (historyContainer) {
            historyContainer.innerHTML = '<p style="color: #888; font-style: italic;">No past interviews found.</p>';
        }
    } catch (err) {
        console.error("Interview history fetch error:", err);
    }

    const endBtn = document.getElementById('end-interview-btn');
    if (endBtn) {
        endBtn.addEventListener('click', async () => {
            if (typeof timerInterval !== 'undefined') clearInterval(timerInterval);

            const activeScreen = document.getElementById('active-interview');
            const resultsScreen = document.getElementById('results-screen');
            if (activeScreen) activeScreen.classList.remove('active');
            if (resultsScreen) resultsScreen.style.display = 'block';

            const score = Math.floor(Math.random() * 40) + 60;
            const feedback = "Strong communication. Technical detail could be expanded upon.";
            try {
                await apiRequest('/interview/save', 'POST', { score, feedback });
                setTimeout(() => {
                    window.location.href = 'dashboard.html';
                }, 1500);
            } catch (err) {
                alert("Could not save interview: " + err.message);
                window.location.href = 'dashboard.html';
            }
        });
    }
}

async function setupChatAPI() {
    const chatbox = document.getElementById('chatbox');
    const form = document.getElementById('chat-form');
    const input = document.getElementById('chat-message');

    try {
        const data = await apiRequest('/chat/my');
        if (chatbox && data && data.data && data.data.length > 0) {
            chatbox.innerHTML = '';
            const chats = data.data.slice().reverse();
            chats.forEach(c => {
                chatbox.innerHTML += `
               <div style="margin-bottom: 1rem;">
                   <p style="color: var(--primary-blue); font-weight: bold; margin-bottom: 0.2rem;">You:</p>
                   <p style="background: #eef2ff; padding: 0.8rem; border-radius: 8px; display: inline-block;">${c.message}</p>
               </div>
               <div style="margin-bottom: 1rem; text-align: right;">
                   <p style="color: #10b981; font-weight: bold; margin-bottom: 0.2rem;">AI Assistant:</p>
                   <p style="background: #f1f5f9; padding: 0.8rem; border-radius: 8px; display: inline-block; text-align: left; white-space: pre-wrap; line-height: 1.5;">${c.response}</p>
               </div>
               <hr style="border: 0; border-top: 1px solid #eee; margin: 1rem 0;">
               `;
            });
            chatbox.scrollTop = chatbox.scrollHeight;
        }
    } catch (err) {
        console.error("Chat fetch error:", err);
    }

    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!input || !input.value.trim()) return;

            const message = input.value.trim();
            input.value = '';

            if (chatbox) {
                chatbox.innerHTML += `
                <div style="margin-bottom: 1rem;">
                    <p style="color: var(--primary-blue); font-weight: bold; margin-bottom: 0.2rem;">You:</p>
                    <p style="background: #eef2ff; padding: 0.8rem; border-radius: 8px; display: inline-block;">${message}</p>
                </div>
                `;
                chatbox.scrollTop = chatbox.scrollHeight;
            }

            try {
                // Temporarily inject a "Typing..." indicator
                const typingId = "typing-" + Date.now();
                if (chatbox) {
                    chatbox.innerHTML += `
                    <div id="${typingId}" style="margin-bottom: 1rem; text-align: right;">
                        <p style="color: #10b981; font-weight: bold; margin-bottom: 0.2rem;">AI Assistant:</p>
                        <p style="background: #f1f5f9; padding: 0.8rem; border-radius: 8px; display: inline-block; text-align: left; color: #64748b; font-style: italic;">Thinking...</p>
                    </div>
                    `;
                    chatbox.scrollTop = chatbox.scrollHeight;
                }

                // Call HuggingFace backend route
                const aiResponse = await apiRequest('/chat/', 'POST', { message });
                const replyText = aiResponse.reply || "Error getting response.";

                // Save to Database
                const data = await apiRequest('/chat/save', 'POST', { message, response: replyText });

                // Replace typing indicator with actual response
                if (chatbox) {
                    const typingEl = document.getElementById(typingId);
                    if (typingEl) typingEl.remove();

                    chatbox.innerHTML += `
                    <div style="margin-bottom: 1rem; text-align: right;">
                        <p style="color: #10b981; font-weight: bold; margin-bottom: 0.2rem;">AI Assistant:</p>
                        <p style="background: #f1f5f9; padding: 0.8rem; border-radius: 8px; display: inline-block; text-align: left; white-space: pre-wrap; line-height: 1.5;">${data.data ? data.data.response : replyText}</p>
                    </div>
                    <hr style="border: 0; border-top: 1px solid #eee; margin: 1rem 0;">
                    `;
                    chatbox.scrollTop = chatbox.scrollHeight;
                }
            } catch (err) {
                alert("Failed to send message: " + err.message);
                // Remove typing indicator on error
                if (chatbox) {
                    const typingEls = chatbox.querySelectorAll('div[id^="typing-"]');
                    typingEls.forEach(el => el.remove());
                }
            }
        });
    }
}

function setupCareerScoreChart() {
    console.log("Setting up career score chart...");
}

window.appUtils = {
    formatDate: (date) => new Intl.DateTimeFormat('en-US').format(new Date(date)),
    getUserName: () => localStorage.getItem('email') ? localStorage.getItem('email').split('@')[0] : 'User'
};
